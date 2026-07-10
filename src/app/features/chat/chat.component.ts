import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { FirebaseService, ChatRoom, ChatMessage, User } from '../../core/services/firebase.service';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.scss']
})
export class ChatComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  rooms: ChatRoom[] = [];
  selectedRoom?: ChatRoom;
  messages: ChatMessage[] = [];
  
  messageInput = '';
  isTyping = false;
  otherParticipantName = 'Chat';

  private subs: Subscription[] = [];

  constructor(
    private authService: AuthService,
    private firebaseService: FirebaseService,
    private router: Router
  ) {}

  ngOnInit() {
    this.currentUser = this.authService.currentUserValue;
    if (!this.currentUser) {
      this.router.navigate(['/auth/login']);
      return;
    }

    this.loadRooms(this.currentUser.uid);
  }

  loadRooms(userId: string) {
    const roomSub = this.firebaseService.getChatRooms(userId).subscribe(list => {
      this.rooms = list;
      
      // Auto-select first room if available and none selected yet
      if (list.length > 0 && !this.selectedRoom) {
        this.selectRoom(list[0]);
      }
    });
    this.subs.push(roomSub);
  }

  selectRoom(room: ChatRoom) {
    this.selectedRoom = room;
    
    // Determine other participant's details
    if (this.currentUser) {
      this.otherParticipantName = room.participantA.id === this.currentUser.uid ? 
        room.participantB.name : room.participantA.name;
    }

    this.loadMessages(room.id);
  }

  loadMessages(roomId: string) {
    // Clear previous subscription if it exists
    const existingMsgSubIdx = this.subs.findIndex(s => s.closed === false); // just check or clear
    
    const msgSub = this.firebaseService.getMessages(roomId).subscribe(list => {
      this.messages = list;
      this.scrollChatBottom();
    });
    this.subs.push(msgSub);
  }

  sendMessage() {
    if (!this.messageInput.trim() || !this.selectedRoom || !this.currentUser) return;

    const content = this.messageInput;
    this.messageInput = '';

    this.firebaseService.sendMessage(
      this.selectedRoom.id,
      this.currentUser.uid,
      this.currentUser.fullName,
      content
    ).subscribe(() => {
      this.scrollChatBottom();
      this.triggerAutoReply();
    });
  }

  triggerAutoReply() {
    if (!this.selectedRoom || !this.currentUser) return;
    
    const roomId = this.selectedRoom.id;
    const opponent = this.selectedRoom.participantA.id === this.currentUser.uid ?
      this.selectedRoom.participantB : this.selectedRoom.participantA;

    this.isTyping = true;

    // Simulate opponent replying
    setTimeout(() => {
      if (this.selectedRoom?.id !== roomId) {
        this.isTyping = false;
        return; // user switched rooms
      }

      const replies = [
        "Sounds good! I am ready to coordinate the donation appointment.",
        "Thank you for reaching out. Yes, I can donate tomorrow morning.",
        "Perfect, let me check the schedule at City General Hospital and get back to you.",
        "I have uploaded my medical certificate. See you at the clinic!",
        "Understood. Let's make sure we have the prescription documents ready."
      ];

      const randomReply = replies[Math.floor(Math.random() * replies.length)];

      this.firebaseService.sendMessage(
        roomId,
        opponent.id,
        opponent.name,
        randomReply
      ).subscribe(() => {
        this.isTyping = false;
        this.scrollChatBottom();
      });
    }, 2000);
  }

  private scrollChatBottom() {
    setTimeout(() => {
      const container = document.querySelector('.messages-stream-container');
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }, 50);
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
  }
}
