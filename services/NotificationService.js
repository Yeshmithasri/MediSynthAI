// services/NotificationService.js
import React, { createContext, useContext, useState, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Configure notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
  const [expoPushToken, setExpoPushToken] = useState('');
  const [notification, setNotification] = useState(null);
  const [permissionStatus, setPermissionStatus] = useState(null);

  useEffect(() => {
    registerForPushNotificationsAsync();
    setupNotificationListeners();
  }, []);

  const setupNotificationListeners = () => {
    // Listener for notifications received while app is foregrounded
    const foregroundSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        setNotification(notification);
        console.log('Notification received (foreground):', notification);
      }
    );

    // Listener for user tapping on notification
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        console.log('Notification tapped:', response);
        // Handle navigation based on notification
      }
    );

    return () => {
      foregroundSubscription.remove();
      responseSubscription.remove();
    };
  };

  const registerForPushNotificationsAsync = async () => {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      setPermissionStatus(finalStatus);
      
      if (finalStatus !== 'granted') {
        console.log('Failed to get push token for push notification!');
        return;
      }

      const token = (await Notifications.getExpoPushTokenAsync()).data;
      setExpoPushToken(token);
      console.log('Expo push token:', token);

      // Save token to backend (implement this)
      // await savePushToken(token);

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('medicine-reminders', {
          name: 'Medicine Reminders',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
          sound: 'default',
        });
      }
    } catch (error) {
      console.error('Error registering for push notifications:', error);
    }
  };

  const scheduleReminder = async (reminder, userProfile) => {
    try {
      const notificationId = `reminder_${reminder.id}_${Date.now()}`;
      const mealTimes = {
        breakfast: userProfile?.breakfastTime ? new Date(userProfile.breakfastTime) : new Date(0, 0, 0, 8, 0),
        lunch: userProfile?.lunchTime ? new Date(userProfile.lunchTime) : new Date(0, 0, 0, 13, 0),
        dinner: userProfile?.dinnerTime ? new Date(userProfile.dinnerTime) : new Date(0, 0, 0, 20, 0),
      };

      const scheduledNotifications = [];

      // Schedule based on reminder type
      if (reminder.scheduleType === 'meal') {
        // Schedule for selected meals
        if (reminder.mealTiming.morning) {
          const breakfastTime = calculateMealTime(mealTimes.breakfast, reminder.foodRelation);
          scheduledNotifications.push(
            scheduleSingleNotification(reminder, breakfastTime, 'morning', notificationId + '_morning')
          );
        }
        
        if (reminder.mealTiming.afternoon) {
          const lunchTime = calculateMealTime(mealTimes.lunch, reminder.foodRelation);
          scheduledNotifications.push(
            scheduleSingleNotification(reminder, lunchTime, 'afternoon', notificationId + '_afternoon')
          );
        }
        
        if (reminder.mealTiming.night) {
          const dinnerTime = calculateMealTime(mealTimes.dinner, reminder.foodRelation);
          scheduledNotifications.push(
            scheduleSingleNotification(reminder, dinnerTime, 'night', notificationId + '_night')
          );
        }
      } else {
        // Schedule custom times
        reminder.customTimes.forEach((customTime, index) => {
          scheduledNotifications.push(
            scheduleSingleNotification(reminder, new Date(customTime.time), `custom_${index}`, notificationId + `_custom_${index}`)
          );
        });
      }

      // Wait for all notifications to be scheduled
      const results = await Promise.all(scheduledNotifications);
      
      // Save reminder details
      await saveScheduledReminder({
        ...reminder,
        notificationId,
        scheduledNotifications: results.filter(r => r.success).map(r => r.id),
        scheduledAt: new Date().toISOString(),
      });

      return {
        success: true,
        notificationId,
        scheduledCount: results.filter(r => r.success).length,
      };
    } catch (error) {
      console.error('Error scheduling reminder:', error);
      return { success: false, error: error.message };
    }
  };

  const scheduleSingleNotification = async (reminder, triggerDate, timeOfDay, identifier) => {
    try {
      const now = new Date();
      let trigger = null;

      if (triggerDate > now) {
        // Schedule for today
        trigger = {
          date: triggerDate,
          repeats: reminder.frequency === 'daily',
        };
      } else {
        // Schedule for tomorrow
        const tomorrow = new Date(triggerDate);
        tomorrow.setDate(tomorrow.getDate() + 1);
        trigger = {
          date: tomorrow,
          repeats: reminder.frequency === 'daily',
        };
      }

      const notificationContent = {
        title: `💊 Time for ${reminder.medicine}`,
        body: getNotificationBody(reminder, timeOfDay),
        data: {
          reminderId: reminder.id,
          medicine: reminder.medicine,
          dosage: reminder.dosage,
          timeOfDay,
          type: 'medicine_reminder',
        },
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        channelId: 'medicine-reminders',
      };

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: notificationContent,
        trigger,
        identifier,
      });

      console.log(`Scheduled notification ${identifier} for ${trigger.date}`);
      return { success: true, id: notificationId };
    } catch (error) {
      console.error(`Error scheduling notification ${identifier}:`, error);
      return { success: false, error: error.message };
    }
  };

  const calculateMealTime = (mealTime, foodRelation) => {
    const time = new Date(mealTime);
    
    switch (foodRelation) {
      case 'before':
        time.setMinutes(time.getMinutes() - 30); // 30 minutes before meal
        break;
      case 'after':
        time.setMinutes(time.getMinutes() + 30); // 30 minutes after meal
        break;
      case 'with':
        // At meal time
        break;
      default:
        time.setMinutes(time.getMinutes() + 30); // Default: after meal
    }
    
    return time;
  };

  const getNotificationBody = (reminder, timeOfDay) => {
    const timeText = timeOfDay === 'morning' ? 'Breakfast' :
                    timeOfDay === 'afternoon' ? 'Lunch' :
                    timeOfDay === 'night' ? 'Dinner' :
                    'Now';
    
    const foodText = reminder.foodRelation === 'before' ? 'before food' :
                    reminder.foodRelation === 'after' ? 'after food' :
                    reminder.foodRelation === 'with' ? 'with food' :
                    '';
    
    return `Take ${reminder.dosage} ${timeText}${foodText ? ` ${foodText}` : ''}.${reminder.notes ? ` Note: ${reminder.notes}` : ''}`;
  };

  const saveScheduledReminder = async (reminderData) => {
    try {
      const existingReminders = await AsyncStorage.getItem('scheduledReminders');
      const reminders = existingReminders ? JSON.parse(existingReminders) : [];
      
      reminders.push(reminderData);
      
      await AsyncStorage.setItem('scheduledReminders', JSON.stringify(reminders));
      console.log('Saved scheduled reminder:', reminderData.notificationId);
    } catch (error) {
      console.error('Error saving scheduled reminder:', error);
    }
  };

  const cancelReminder = async (notificationId) => {
    try {
      // Cancel all notifications for this reminder
      const identifiers = await Notifications.getAllScheduledNotificationsAsync();
      const reminderNotifications = identifiers.filter(id => id.includes(notificationId));
      
      await Promise.all(
        reminderNotifications.map(id => Notifications.cancelScheduledNotificationAsync(id))
      );

      // Remove from storage
      const existingReminders = await AsyncStorage.getItem('scheduledReminders');
      if (existingReminders) {
        const reminders = JSON.parse(existingReminders);
        const filteredReminders = reminders.filter(r => r.notificationId !== notificationId);
        await AsyncStorage.setItem('scheduledReminders', JSON.stringify(filteredReminders));
      }

      console.log(`Cancelled reminder: ${notificationId}`);
      return { success: true };
    } catch (error) {
      console.error('Error cancelling reminder:', error);
      return { success: false, error: error.message };
    }
  };

  const cancelAllReminders = async () => {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      await AsyncStorage.removeItem('scheduledReminders');
      console.log('Cancelled all reminders');
      return { success: true };
    } catch (error) {
      console.error('Error cancelling all reminders:', error);
      return { success: false, error: error.message };
    }
  };

  const getScheduledReminders = async () => {
    try {
      const reminders = await AsyncStorage.getItem('scheduledReminders');
      return reminders ? JSON.parse(reminders) : [];
    } catch (error) {
      console.error('Error getting scheduled reminders:', error);
      return [];
    }
  };

  const value = {
    expoPushToken,
    notification,
    permissionStatus,
    scheduleReminder,
    cancelReminder,
    cancelAllReminders,
    getScheduledReminders,
    registerForPushNotificationsAsync,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);