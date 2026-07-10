const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

/**
 * 1. Trigger: sendEmergencyNotification
 * Runs on new blood request added to Realtime Database at '/bloodRequests/{reqId}'.
 * Matches by blood group and alerts matching voluntary donors with notification documents.
 */
exports.sendEmergencyNotification = functions.database.ref('/bloodRequests/{reqId}')
  .onCreate(async (snapshot, context) => {
    const requestData = snapshot.val();
    if (!requestData) return null;

    const requiredBloodGroup = requestData.bloodGroup;
    const patientName = requestData.patientName;
    const hospitalName = requestData.hospitalName;

    const db = admin.database();
    
    try {
      // Fetch all donors
      const donorsSnap = await db.ref('/donors').once('value');
      const donors = donorsSnap.val();
      if (!donors) return null;

      const promises = [];

      // Iterate and notify matching eligible donors
      Object.keys(donors).forEach(donorUid => {
        const donor = donors[donorUid];
        if (donor.bloodGroup === requiredBloodGroup && donor.eligibilityStatus === 'Eligible') {
          // Push notification document
          const notifId = 'notif-' + Math.random().toString(36).substring(2, 8).toUpperCase();
          const notification = {
            id: notifId,
            userId: donorUid,
            title: `🚨 EMERGENCY ${requiredBloodGroup} Request`,
            body: `${patientName} needs blood at ${hospitalName}. Please check matching requests!`,
            type: 'emergency',
            read: false,
            timestamp: new Date().toISOString()
          };
          
          // Save directly under user's notification feed
          promises.push(db.ref(`/notifications/${donorUid}/${notifId}`).set(notification));
        }
      });

      await Promise.all(promises);
      console.log(`Emergency notifications dispatched for request: ${context.params.reqId}`);
      return true;
    } catch (error) {
      console.error('Error dispatching notifications:', error);
      return false;
    }
  });

/**
 * 2. Trigger: awardBloodCoins
 * Runs when an appointment at '/appointments/{apptId}' is updated.
 * If status changes to 'Completed', calculates points and updates the donor's profile.
 */
exports.awardBloodCoins = functions.database.ref('/appointments/{apptId}')
  .onUpdate(async (change, context) => {
    const beforeData = change.before.val();
    const afterData = change.after.val();

    if (!beforeData || !afterData) return null;

    // Check if status transitioned to 'Completed'
    if (beforeData.status !== 'Completed' && afterData.status === 'Completed') {
      const donorId = afterData.donorId;
      const bloodGroup = afterData.donorBloodGroup;
      const appointmentDate = afterData.date;
      const db = admin.database();

      try {
        const donorRef = db.ref(`/donors/${donorId}`);
        const userRef = db.ref(`/users/${donorId}`);
        
        // Use database transaction to update donor coins and eligibility status
        await donorRef.transaction((donor) => {
          if (donor) {
            // Base coins award
            let coinsEarned = 100;
            let newBadge = 'First Blood';

            // Add rare group bonus
            if (['AB-', 'O-', 'B-'].includes(bloodGroup)) {
              coinsEarned += 50;
            }

            donor.coins = (donor.coins || 0) + coinsEarned;
            donor.lastDonationDate = appointmentDate;
            donor.eligibilityStatus = 'Ineligible';

            // Calculate upcoming eligibility (3 months)
            const nextDate = new Date(appointmentDate);
            nextDate.setMonth(nextDate.getMonth() + 3);
            donor.upcomingDonationDate = nextDate.toISOString().split('T')[0];

            // Initialize badges array if empty
            if (!donor.badges) {
              donor.badges = [];
            }
            // Add badge
            if (!donor.badges.includes(newBadge)) {
              donor.badges.push(newBadge);
            }
          }
          return donor;
        });

        // Sync main users profile
        await userRef.update({
          bloodGroup: bloodGroup
        });

        // Insert notification message
        const notifId = 'notif-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        await db.ref(`/notifications/${donorId}/${notifId}`).set({
          id: notifId,
          userId: donorId,
          title: 'Donation Completed! 🪙',
          body: `Thank you for saving lives! Your Blood Coins balance has been updated.`,
          type: 'reward',
          read: false,
          timestamp: new Date().toISOString()
        });

        console.log(`Successfully rewarded coins to donor: ${donorId}`);
        return true;
      } catch (error) {
        console.error('Error awarding coins:', error);
        return false;
      }
    }
    return null;
  });

/**
 * 3. Callable HTTPS Function: transferBloodUnits
 * Atomically transfers blood units from a blood bank inventory node to a hospital inventory node.
 */
exports.transferBloodUnits = functions.https.onCall(async (data, context) => {
  // Ensure the caller is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'The function must be called while authenticated.');
  }

  const { sourceInvId, targetHospitalId, unitsToTransfer } = data;
  if (!sourceInvId || !targetHospitalId || !unitsToTransfer || unitsToTransfer <= 0) {
    throw new functions.https.HttpsError('invalid-argument', 'Missing or invalid parameters.');
  }

  const db = admin.database();
  const sourceRef = db.ref(`/inventory/${sourceInvId}`);

  try {
    const sourceSnap = await sourceRef.once('value');
    const sourceInv = sourceSnap.val();

    if (!sourceInv) {
      throw new functions.https.HttpsError('not-found', 'Source inventory item not found.');
    }

    if (sourceInv.unitsAvailable < unitsToTransfer) {
      throw new functions.https.HttpsError('failed-precondition', 'Insufficient inventory units available.');
    }

    // Perform transaction update
    await sourceRef.transaction((inv) => {
      if (inv) {
        inv.unitsAvailable -= unitsToTransfer;
        inv.status = inv.unitsAvailable === 0 ? 'Expired' : (inv.unitsAvailable <= 3 ? 'Low' : 'Available');
      }
      return inv;
    });

    // Find or create hospital inventory record for matching blood type
    const inventorySnap = await db.ref('/inventory').once('value');
    const inventory = inventorySnap.val() || {};
    let targetInvId = null;

    Object.keys(inventory).forEach(key => {
      const inv = inventory[key];
      if (inv.bloodBankOrHospitalId === targetHospitalId && inv.bloodGroup === sourceInv.bloodGroup) {
        targetInvId = key;
      }
    });

    if (targetInvId) {
      const targetRef = db.ref(`/inventory/${targetInvId}`);
      await targetRef.transaction((inv) => {
        if (inv) {
          inv.unitsAvailable += unitsToTransfer;
        }
        return inv;
      });
    } else {
      // Create new inventory node for target hospital
      const newKey = db.ref('/inventory').push().key;
      await db.ref(`/inventory/${newKey}`).set({
        id: newKey,
        bloodBankOrHospitalId: targetHospitalId,
        bloodBankOrHospitalName: 'City General Hospital', // Default target facility name
        bloodGroup: sourceInv.bloodGroup,
        unitsAvailable: unitsToTransfer,
        expiryDate: new Date(new Date().setDate(new Date().getDate() + 35)).toISOString().split('T')[0],
        status: 'Available'
      });
    }

    return { success: true, message: 'Inventory transferred successfully.' };
  } catch (error) {
    console.error('Transfer transaction failed:', error);
    throw new functions.https.HttpsError('internal', 'Inventory transfer transaction failed.');
  }
});
