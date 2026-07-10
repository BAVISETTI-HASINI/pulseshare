import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, from, of } from 'rxjs';
import { map, delay } from 'rxjs/operators';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, get, child, update, push, onValue } from 'firebase/database';
import { environment } from '../../../environments/environment';

// Interface Types
export interface User {
  uid: string;
  email: string;
  fullName: string;
  role: 'Admin' | 'Donor' | 'Recipient' | 'Hospital' | 'Blood Bank' | 'Volunteer';
  bloodGroup?: string;
  location?: string;
  profilePic?: string;
  age?: number;
  weight?: number;
  gender?: string;
  phone?: string;
}

export interface DonorProfile extends User {
  dob: string;
  height: number;
  weight: number;
  medicalConditions: string[];
  lastDonationDate?: string;
  emergencyContact: { name: string; phone: string };
  address: string;
  pinCode: string;
  gpsLocation?: { lat: number; lng: number };
  govIdUrl?: string;
  certUrl?: string;
  coins: number;
  badges: string[];
  eligibilityStatus: 'Eligible' | 'Ineligible' | 'Deferred';
  upcomingDonationDate?: string;
}

export interface BloodRequest {
  id: string;
  patientName: string;
  hospitalName: string;
  bloodGroup: string;
  unitsNeeded: number;
  unitsFulfilled: number;
  reason: string;
  doctorName: string;
  emergencyLevel: 'Critical' | 'Urgent' | 'Standard';
  dateRequired: string;
  location: string;
  latitude: number;
  longitude: number;
  prescriptionUrl?: string;
  status: 'Pending' | 'Accepted' | 'Completed' | 'Cancelled';
  createdAt: string;
  createdBy: string;
  acceptedBy?: string;
  acceptorPhone?: string;
}

export interface Appointment {
  id: string;
  donorId: string;
  donorName: string;
  donorBloodGroup: string;
  hospitalId: string;
  hospitalName: string;
  date: string;
  timeSlot: string;
  qrCodeData: string;
  status: 'Scheduled' | 'Completed' | 'NoShow' | 'Cancelled';
  healthReport?: {
    hemoglobin: number;
    bloodPressure: string;
    pulseRate: number;
    weight: number;
    status: string;
  };
}

export interface BloodInventory {
  id: string;
  bloodBankOrHospitalId: string;
  bloodBankOrHospitalName: string;
  bloodGroup: string;
  unitsAvailable: number;
  expiryDate: string;
  status: 'Available' | 'Low' | 'Expired';
}

export interface RewardVoucher {
  id: string;
  title: string;
  costCoins: number;
  category: 'Voucher' | 'Coupon' | 'Discount';
  merchantName: string;
  description: string;
  promoCode: string;
  logo: string;
}

export interface RedeemedVoucher {
  id: string;
  userId: string;
  voucherId: string;
  voucherTitle: string;
  promoCode: string;
  costCoins: number;
  redeemedAt: string;
  merchantName: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: string;
  imageUrl?: string;
  docUrl?: string;
}

export interface ChatRoom {
  id: string;
  participantA: { id: string; name: string; role: string };
  participantB: { id: string; name: string; role: string };
  lastMessage?: string;
  lastMessageTime?: string;
}

export interface BlogArticle {
  id: string;
  title: string;
  author: string;
  category: string;
  summary: string;
  content: string;
  imageUrl: string;
  likes: number;
  date: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'appointment' | 'emergency' | 'reward' | 'general' | 'chat';
  read: boolean;
  timestamp: string;
}

export interface CampEvent {
  id: string;
  title: string;
  organizer: string;
  location: string;
  date: string;
  time: string;
  description: string;
  volunteersCount: number;
  registeredVolunteers: string[];
}

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  // Initialize Real Firebase SDK
  public app = initializeApp(environment.firebaseConfig);
  public db = getDatabase(this.app);

  // BehaviorSubjects holding live data
  private users$ = new BehaviorSubject<User[]>([]);
  private donors$ = new BehaviorSubject<DonorProfile[]>([]);
  private bloodRequests$ = new BehaviorSubject<BloodRequest[]>([]);
  private appointments$ = new BehaviorSubject<Appointment[]>([]);
  private inventory$ = new BehaviorSubject<BloodInventory[]>([]);
  private rewards$ = new BehaviorSubject<RewardVoucher[]>([]);
  private redeemedVouchers$ = new BehaviorSubject<RedeemedVoucher[]>([]);
  private notifications$ = new BehaviorSubject<NotificationItem[]>([]);
  private chatRooms$ = new BehaviorSubject<ChatRoom[]>([]);
  private messages$ = new BehaviorSubject<{ [roomId: string]: ChatMessage[] }>({});
  private blogs$ = new BehaviorSubject<BlogArticle[]>([]);
  private events$ = new BehaviorSubject<CampEvent[]>([]);

  constructor() {
    this.initializeLiveDatabase();
    this.startRealtimeListeners();
  }

  private initializeLiveDatabase() {
    get(child(ref(this.db), 'users')).then((snapshot) => {
      if (!snapshot.exists()) {
        // Seeding database
        console.log('Seeding Realtime Database with initial mock records...');

        const initialUsers: User[] = [
          { uid: 'admin-1', email: 'admin@pulseshare.org', fullName: 'Dr. Sarah Connor', role: 'Admin', profilePic: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150' },
          { uid: 'donor-1', email: 'donor@gmail.com', fullName: 'Alex Rivera', role: 'Donor', bloodGroup: 'O+', location: 'San Francisco, CA', profilePic: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150', age: 29, weight: 78, gender: 'Male', phone: '+1 555-0199' },
          { uid: 'donor-2', email: 'donor2@gmail.com', fullName: 'Elena Rostova', role: 'Donor', bloodGroup: 'A-', location: 'Oakland, CA', profilePic: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', age: 26, weight: 62, gender: 'Female', phone: '+1 555-0188' },
          { uid: 'donor-3', email: 'rare@gmail.com', fullName: 'Marcus Vance', role: 'Donor', bloodGroup: 'AB-', location: 'San Jose, CA', profilePic: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', age: 35, weight: 85, gender: 'Male', phone: '+1 555-0177' },
          { uid: 'recipient-1', email: 'recipient@gmail.com', fullName: 'David Miller', role: 'Recipient', bloodGroup: 'O+', location: 'San Francisco, CA', profilePic: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150', age: 42, weight: 70, gender: 'Male', phone: '+1 555-0166' },
          { uid: 'hospital-1', email: 'hospital@cityhealth.org', fullName: 'City General Hospital', role: 'Hospital', location: 'San Francisco, CA', profilePic: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=150', phone: '+1 555-0155' },
          { uid: 'bloodbank-1', email: 'bank@redcross.org', fullName: 'Metropolitan Blood Services', role: 'Blood Bank', location: 'Oakland, CA', profilePic: 'https://images.unsplash.com/photo-1579684389782-64d84b5e901d?w=150', phone: '+1 555-0144' },
          { uid: 'volunteer-1', email: 'volunteer@gmail.com', fullName: 'Rachel Green', role: 'Volunteer', location: 'San Jose, CA', profilePic: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150', phone: '+1 555-0133' }
        ];

        const initialDonors: DonorProfile[] = [
          {
            uid: 'donor-1', email: 'donor@gmail.com', fullName: 'Alex Rivera', role: 'Donor', bloodGroup: 'O+', location: 'San Francisco, CA', profilePic: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150', age: 29, weight: 78, gender: 'Male', phone: '+1 555-0199',
            dob: '1997-05-14', height: 180, medicalConditions: [], lastDonationDate: '2026-04-10', emergencyContact: { name: 'Maria Rivera', phone: '+1 555-0190' }, address: '456 Mission St, San Francisco, CA', pinCode: '94105', gpsLocation: { lat: 37.7876, lng: -122.4007 }, coins: 250, badges: ['First Blood', 'Life Saver'], eligibilityStatus: 'Eligible'
          },
          {
            uid: 'donor-2', email: 'donor2@gmail.com', fullName: 'Elena Rostova', role: 'Donor', bloodGroup: 'A-', location: 'Oakland, CA', profilePic: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', age: 26, weight: 62, gender: 'Female', phone: '+1 555-0188',
            dob: '2000-08-22', height: 168, medicalConditions: ['Minor asthma'], lastDonationDate: '2026-06-01', emergencyContact: { name: 'Dmitri Rostov', phone: '+1 555-0180' }, address: '789 Broadway, Oakland, CA', pinCode: '94607', gpsLocation: { lat: 37.8044, lng: -122.2712 }, coins: 100, badges: ['First Blood'], eligibilityStatus: 'Ineligible', upcomingDonationDate: '2026-09-01'
          },
          {
            uid: 'donor-3', email: 'rare@gmail.com', fullName: 'Marcus Vance', role: 'Donor', bloodGroup: 'AB-', location: 'San Jose, CA', profilePic: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', age: 35, weight: 85, gender: 'Male', phone: '+1 555-0177',
            dob: '1991-03-03', height: 185, medicalConditions: [], lastDonationDate: '2025-12-15', emergencyContact: { name: 'Theresa Vance', phone: '+1 555-0170' }, address: '123 Market St, San Jose, CA', pinCode: '95113', gpsLocation: { lat: 37.3382, lng: -121.8863 }, coins: 450, badges: ['First Blood', 'Life Saver', 'Rare Blood Hero', 'Gold Donor'], eligibilityStatus: 'Eligible'
          }
        ];

        const initialRequests = {
          'req-1': { id: 'req-1', patientName: 'Emma Watson', hospitalName: 'City General Hospital', bloodGroup: 'O+', unitsNeeded: 3, unitsFulfilled: 1, reason: 'Emergency Cardiac Surgery', doctorName: 'Dr. James Carter', emergencyLevel: 'Critical', dateRequired: '2026-07-11', location: 'San Francisco, CA', latitude: 37.7858, longitude: -122.4065, status: 'Pending', createdAt: new Date().toISOString(), createdBy: 'recipient-1' }
        };

        const initialInventory = {
          'inv-1': { id: 'inv-1', bloodBankOrHospitalId: 'hospital-1', bloodBankOrHospitalName: 'City General Hospital', bloodGroup: 'O+', unitsAvailable: 15, expiryDate: '2026-08-10', status: 'Available' },
          'inv-2': { id: 'inv-2', bloodBankOrHospitalId: 'hospital-1', bloodBankOrHospitalName: 'City General Hospital', bloodGroup: 'O-', unitsAvailable: 2, expiryDate: '2026-07-28', status: 'Low' },
          'inv-5': { id: 'inv-5', bloodBankOrHospitalId: 'bloodbank-1', bloodBankOrHospitalName: 'Metropolitan Blood Services', bloodGroup: 'O+', unitsAvailable: 120, expiryDate: '2026-08-20', status: 'Available' }
        };

        const initialRewards = {
          'v-1': { id: 'v-1', title: '$25 Amazon Gift Voucher', costCoins: 200, category: 'Voucher', merchantName: 'Amazon', description: 'Redeem for any products on Amazon.com.', promoCode: 'AMZ-DONOR-25USD-PS', logo: 'https://cdn.svgporn.com/logos/amazon-icon.svg' },
          'v-2': { id: 'v-2', title: '$15 Zomato Food Coupon', costCoins: 120, category: 'Coupon', merchantName: 'Zomato', description: 'Get flat $15 off on your next food order.', promoCode: 'ZMT-FEAST-15-OFF', logo: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=60&fit=crop' },
          'v-6': { id: 'v-6', title: 'Comprehensive Health Checkup', costCoins: 400, category: 'Coupon', merchantName: 'HealthLab Clinics', description: 'Get a full laboratory blood chemistry profile test for free.', promoCode: 'LAB-HEALTHY-DONOR', logo: 'https://images.unsplash.com/photo-1579154204601-01588f351167?w=60&fit=crop' }
        };

        const initialBlogs = {
          'b-1': { id: 'b-1', title: 'Why Donating Blood is Good for Your Health', author: 'Dr. Sarah Connor', category: 'Health Tips', summary: 'Blood donation benefits the donor by maintaining iron levels.', content: 'Many people know that donating blood helps save lives. However, regular blood donation is linked to lower blood pressure and a lower risk of heart attacks.', imageUrl: 'https://images.unsplash.com/photo-1512678080530-7760d81faba6?w=600&fit=crop', likes: 42, date: '2026-07-05' },
          'b-3': { id: 'b-3', title: 'PulseShare Community Spotlight: 100 Donations!', author: 'PulseShare Team', category: 'Success Stories', summary: 'We celebrate Marcus Vance, who recently completed his 100th blood donation unit.', content: 'Marcus Vance started donating blood at age 18. Now, he has reached the milestone of 100 blood units.', imageUrl: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?w=600&fit=crop', likes: 95, date: '2026-07-09' }
        };

        const initialEvents = {
          'ev-1': { id: 'ev-1', title: 'Summer Life-Saver Blood Drive', organizer: 'Red Cross Foundation', location: 'Civic Center Hall, San Francisco', date: '2026-07-18', time: '10:00 AM - 04:00 PM', description: 'Join our annual summer campaign.', volunteersCount: 1, registeredVolunteers: ['volunteer-1'] }
        };

        // Commit to database
        set(ref(this.db), {
          users: this.listToMap(initialUsers, 'uid'),
          donors: this.listToMap(initialDonors, 'uid'),
          bloodRequests: initialRequests,
          appointments: {},
          inventory: initialInventory,
          rewards: initialRewards,
          redeemedVouchers: {},
          notifications: {},
          chatRooms: {},
          messages: {},
          blogs: initialBlogs,
          events: initialEvents
        });
      }
    });
  }

  private listToMap(list: any[], keyField: string) {
    const map: any = {};
    list.forEach(item => {
      map[item[keyField]] = item;
    });
    return map;
  }

  private startRealtimeListeners() {
    // Users sync
    onValue(ref(this.db, 'users'), (snap) => {
      const data = snap.val();
      this.users$.next(data ? Object.values(data) : []);
    });

    // Donors sync
    onValue(ref(this.db, 'donors'), (snap) => {
      const data = snap.val();
      this.donors$.next(data ? Object.values(data) : []);
    });

    // Requests sync
    onValue(ref(this.db, 'bloodRequests'), (snap) => {
      const data = snap.val();
      this.bloodRequests$.next(data ? Object.values(data) : []);
    });

    // Appointments sync
    onValue(ref(this.db, 'appointments'), (snap) => {
      const data = snap.val();
      this.appointments$.next(data ? Object.values(data) : []);
    });

    // Inventory sync
    onValue(ref(this.db, 'inventory'), (snap) => {
      const data = snap.val();
      this.inventory$.next(data ? Object.values(data) : []);
    });

    // Rewards sync
    onValue(ref(this.db, 'rewards'), (snap) => {
      const data = snap.val();
      this.rewards$.next(data ? Object.values(data) : []);
    });

    // Redeemed sync
    onValue(ref(this.db, 'redeemedVouchers'), (snap) => {
      const data = snap.val();
      this.redeemedVouchers$.next(data ? Object.values(data) : []);
    });

    // Notifications sync
    onValue(ref(this.db, 'notifications'), (snap) => {
      const data = snap.val();
      const allNotifs: NotificationItem[] = [];
      if (data) {
        Object.keys(data).forEach(uid => {
          allNotifs.push(...(Object.values(data[uid]) as NotificationItem[]));
        });
      }
      this.notifications$.next(allNotifs);
    });

    // ChatRooms sync
    onValue(ref(this.db, 'chatRooms'), (snap) => {
      const data = snap.val();
      this.chatRooms$.next(data ? Object.values(data) : []);
    });

    // Messages sync
    onValue(ref(this.db, 'messages'), (snap) => {
      const data = snap.val() || {};
      const result: { [roomId: string]: ChatMessage[] } = {};
      Object.keys(data).forEach(roomId => {
        result[roomId] = Object.values(data[roomId]);
      });
      this.messages$.next(result);
    });

    // Blogs sync
    onValue(ref(this.db, 'blogs'), (snap) => {
      const data = snap.val();
      this.blogs$.next(data ? Object.values(data) : []);
    });

    // Events sync
    onValue(ref(this.db, 'events'), (snap) => {
      const data = snap.val();
      this.events$.next(data ? Object.values(data) : []);
    });
  }

  // --- Firestore Live APIs ---

  getUsers(): Observable<User[]> { return this.users$.asObservable(); }
  getDonors(): Observable<DonorProfile[]> { return this.donors$.asObservable(); }
  getDonorById(uid: string): Observable<DonorProfile | undefined> {
    return this.donors$.pipe(map(list => list.find(d => d.uid === uid)));
  }

  updateDonorProfile(uid: string, updates: Partial<DonorProfile>): Observable<DonorProfile> {
    return from(update(ref(this.db, `donors/${uid}`), updates)).pipe(
      map(() => {
        // Also update users table
        update(ref(this.db, `users/${uid}`), updates);
        return { ...this.donors$.value.find(d => d.uid === uid), ...updates } as DonorProfile;
      })
    );
  }

  // Blood Requests
  getBloodRequests(): Observable<BloodRequest[]> { return this.bloodRequests$.asObservable(); }
  
  createBloodRequest(req: Omit<BloodRequest, 'id' | 'createdAt' | 'unitsFulfilled'>): Observable<BloodRequest> {
    const newRef = push(ref(this.db, 'bloodRequests'));
    const newRequest: BloodRequest = {
      ...req,
      id: newRef.key || '',
      unitsFulfilled: 0,
      createdAt: new Date().toISOString()
    };
    return from(set(newRef, newRequest)).pipe(map(() => newRequest));
  }

  acceptBloodRequest(reqId: string, donorId: string, donorName: string, donorPhone: string): Observable<BloodRequest> {
    const reqRef = ref(this.db, `bloodRequests/${reqId}`);
    const updates = {
      status: 'Accepted',
      acceptedBy: donorId,
      acceptorPhone: donorPhone,
      unitsFulfilled: 1
    };
    return from(update(reqRef, updates)).pipe(
      map(() => {
        // Create direct notification to recipient
        const matchReq = this.bloodRequests$.value.find(r => r.id === reqId);
        if (matchReq) {
          this.createNotification(
            matchReq.createdBy,
            'Request Match Found!',
            `${donorName} is arriving to donate group ${matchReq.bloodGroup} at the hospital!`,
            'emergency'
          );
        }
        return { ...matchReq, ...updates } as BloodRequest;
      })
    );
  }

  completeBloodRequest(reqId: string): Observable<BloodRequest> {
    const reqRef = ref(this.db, `bloodRequests/${reqId}`);
    return from(update(reqRef, { status: 'Completed' })).pipe(
      map(() => this.bloodRequests$.value.find(r => r.id === reqId) as BloodRequest)
    );
  }

  // Appointments
  getAppointments(): Observable<Appointment[]> { return this.appointments$.asObservable(); }
  getAppointmentsByDonor(donorId: string): Observable<Appointment[]> {
    return this.appointments$.pipe(map(list => list.filter(a => a.donorId === donorId)));
  }
  getAppointmentsByHospital(hospitalId: string): Observable<Appointment[]> {
    return this.appointments$.pipe(map(list => list.filter(a => a.hospitalId === hospitalId)));
  }

  createAppointment(appt: Omit<Appointment, 'id' | 'qrCodeData' | 'status'>): Observable<Appointment> {
    const newRef = push(ref(this.db, 'appointments'));
    const id = newRef.key || '';
    const newAppt: Appointment = {
      ...appt,
      id,
      qrCodeData: `PulseShare-APPT-${appt.donorId.toUpperCase()}-${appt.date.replace(/-/g, '')}`,
      status: 'Scheduled'
    };
    return from(set(newRef, newAppt)).pipe(map(() => newAppt));
  }

  approveDonationAppointment(apptId: string, healthData: Appointment['healthReport']): Observable<Appointment> {
    const apptRef = ref(this.db, `appointments/${apptId}`);
    // Update appointment status to Completed in the Realtime Database.
    // The Cloud Function backend trigger handles awarding coins and syncing inventory.
    return from(update(apptRef, { status: 'Completed', healthReport: healthData })).pipe(
      map(() => this.appointments$.value.find(a => a.id === apptId) as Appointment)
    );
  }

  // Inventory
  getInventory(): Observable<BloodInventory[]> { return this.inventory$.asObservable(); }
  
  updateInventoryUnits(invId: string, units: number): Observable<BloodInventory> {
    const invRef = ref(this.db, `inventory/${invId}`);
    const updates = {
      unitsAvailable: units,
      status: units === 0 ? 'Expired' : (units <= 3 ? 'Low' : 'Available')
    };
    return from(update(invRef, updates)).pipe(
      map(() => this.inventory$.value.find(i => i.id === invId) as BloodInventory)
    );
  }

  // Vouchers
  getRewardVouchers(): Observable<RewardVoucher[]> { return this.rewards$.asObservable(); }
  
  getRedeemedVouchers(userId: string): Observable<RedeemedVoucher[]> {
    return this.redeemedVouchers$.pipe(map(list => list.filter(v => v.userId === userId)));
  }

  redeemVoucher(userId: string, voucherId: string): Observable<RedeemedVoucher> {
    const donor = this.donors$.value.find(d => d.uid === userId);
    const voucher = this.rewards$.value.find(v => v.id === voucherId);
    if (!donor || !voucher || donor.coins < voucher.costCoins) {
      throw new Error('Insufficient coins or invalid profile.');
    }

    // Deduct coins
    update(ref(this.db, `donors/${userId}`), { coins: donor.coins - voucher.costCoins });

    const newRef = push(ref(this.db, 'redeemedVouchers'));
    const redemption: RedeemedVoucher = {
      id: newRef.key || '',
      userId,
      voucherId,
      voucherTitle: voucher.title,
      promoCode: voucher.promoCode + '-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
      costCoins: voucher.costCoins,
      redeemedAt: new Date().toISOString(),
      merchantName: voucher.merchantName
    };
    return from(set(newRef, redemption)).pipe(map(() => redemption));
  }

  // Leaderboard
  getLeaderboard(): Observable<any[]> {
    return this.donors$.pipe(
      map(list => {
        return list.map(d => ({
          name: d.fullName,
          bloodGroup: d.bloodGroup || 'O+',
          coins: d.coins,
          badgesCount: d.badges ? d.badges.length : 0
        })).sort((a, b) => b.coins - a.coins);
      })
    );
  }

  // Notifications
  getNotifications(userId: string): Observable<NotificationItem[]> {
    return this.notifications$.pipe(map(list => list.filter(n => n.userId === userId)));
  }

  createNotification(userId: string, title: string, body: string, type: NotificationItem['type']) {
    const newRef = push(ref(this.db, `notifications/${userId}`));
    const notification: NotificationItem = {
      id: newRef.key || '',
      userId,
      title,
      body,
      type,
      read: false,
      timestamp: new Date().toISOString()
    };
    set(newRef, notification);
  }

  markNotificationAsRead(nId: string) {
    const allNotifs = this.notifications$.value;
    const match = allNotifs.find(n => n.id === nId);
    if (match) {
      update(ref(this.db, `notifications/${match.userId}/${nId}`), { read: true });
    }
  }

  // Messaging (Chats)
  getChatRooms(userId: string): Observable<ChatRoom[]> {
    return this.chatRooms$.pipe(
      map(list => list.filter(r => r.participantA.id === userId || r.participantB.id === userId))
    );
  }

  getMessages(roomId: string): Observable<ChatMessage[]> {
    return this.messages$.pipe(map(rooms => rooms[roomId] || []));
  }

  getOrCreateChatRoom(userId: string, opponentId: string): Observable<ChatRoom> {
    const existing = this.chatRooms$.value.find(r => 
      (r.participantA.id === userId && r.participantB.id === opponentId) ||
      (r.participantA.id === opponentId && r.participantB.id === userId)
    );

    if (existing) return of(existing);

    // Fetch user names
    const users = this.users$.value;
    const userA = users.find(u => u.uid === userId);
    const userB = users.find(u => u.uid === opponentId);

    const newRef = push(ref(this.db, 'chatRooms'));
    const newRoom: ChatRoom = {
      id: newRef.key || '',
      participantA: { id: userId, name: userA ? userA.fullName : 'User', role: userA ? userA.role : 'Donor' },
      participantB: { id: opponentId, name: userB ? userB.fullName : 'Contact', role: userB ? userB.role : 'Recipient' },
      lastMessage: 'Chat opened',
      lastMessageTime: new Date().toISOString()
    };

    return from(set(newRef, newRoom)).pipe(map(() => newRoom));
  }

  sendMessage(roomId: string, senderId: string, senderName: string, content: string): Observable<ChatMessage> {
    const newRef = push(ref(this.db, `messages/${roomId}`));
    const msg: ChatMessage = {
      id: newRef.key || '',
      senderId,
      senderName,
      content,
      timestamp: new Date().toISOString()
    };
    return from(set(newRef, msg)).pipe(
      map(() => {
        // Update chat room last message timestamp
        update(ref(this.db, `chatRooms/${roomId}`), {
          lastMessage: content,
          lastMessageTime: new Date().toISOString()
        });
        return msg;
      })
    );
  }

  // Blogs & Events
  getBlogs(): Observable<BlogArticle[]> { return this.blogs$.asObservable(); }
  getEvents(): Observable<CampEvent[]> { return this.events$.asObservable(); }

  registerForEvent(eventId: string, userId: string): Observable<CampEvent> {
    const ev = this.events$.value.find(e => e.id === eventId);
    if (!ev) throw new Error('Event not found');

    const updatedVolunteers = ev.registeredVolunteers ? [...ev.registeredVolunteers] : [];
    if (!updatedVolunteers.includes(userId)) {
      updatedVolunteers.push(userId);
    }

    const updates = {
      registeredVolunteers: updatedVolunteers,
      volunteersCount: updatedVolunteers.length
    };

    return from(update(ref(this.db, `events/${eventId}`), updates)).pipe(
      map(() => ({ ...ev, ...updates } as CampEvent))
    );
  }
}
