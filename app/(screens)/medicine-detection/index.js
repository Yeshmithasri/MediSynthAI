// app/(screens)/medicine-detection/index.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { scheduleReminder } from '../../../services/NotificationService';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../theme';

export default function MedicineDetectionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [extractedData, setExtractedData] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [showTimePicker, setShowTimePicker] = useState(null);
  const [selectedReminderId, setSelectedReminderId] = useState(null);
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [matchResult, setMatchResult] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Load extracted data
      const dataString = await AsyncStorage.getItem('extractedData');
      if (dataString) {
        const data = JSON.parse(dataString);
        setExtractedData(data);
        initializeReminders(data.prescription?.medicines || []);
        setMatchResult(data.matchResult);
      }

      // Load user profile
      const profileString = await AsyncStorage.getItem('userProfile');
      if (profileString) {
        const profile = JSON.parse(profileString);
        setUserProfile({
          ...profile,
          breakfastTime: new Date(profile.breakfastTime),
          lunchTime: new Date(profile.lunchTime),
          dinnerTime: new Date(profile.dinnerTime),
        });
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const initializeReminders = (medicines) => {
    const initialReminders = medicines.map((med, index) => ({
      id: `reminder_${Date.now()}_${index}`,
      medicine: med.medicine || `Medicine ${index + 1}`,
      dosage: med.dosage || 'As directed',
      timing: med.timing || 'morning, afternoon, night',
      frequency: 'daily',
      enabled: true,
      scheduleType: 'meal', // 'meal' or 'custom'
      mealTiming: {
        morning: med.timing?.includes('morning') || true,
        afternoon: med.timing?.includes('afternoon') || false,
        night: med.timing?.includes('night') || false,
      },
      customTimes: [],
      foodRelation: 'after', // 'before', 'after', 'with'
      notes: '',
    }));
    setReminders(initialReminders);
  };

  const updateReminder = (id, field, value) => {
    setReminders(reminders.map(reminder =>
      reminder.id === id ? { ...reminder, [field]: value } : reminder
    ));
  };

  const toggleMealTiming = (reminderId, meal) => {
    setReminders(reminders.map(reminder => {
      if (reminder.id === reminderId) {
        return {
          ...reminder,
          mealTiming: {
            ...reminder.mealTiming,
            [meal]: !reminder.mealTiming[meal],
          },
        };
      }
      return reminder;
    }));
  };

  const addCustomTime = (reminderId) => {
    const newTime = new Date();
    newTime.setHours(9, 0, 0, 0); // Default 9:00 AM
    
    setReminders(reminders.map(reminder => {
      if (reminder.id === reminderId) {
        return {
          ...reminder,
          customTimes: [...reminder.customTimes, {
            id: Date.now(),
            time: newTime,
            enabled: true,
          }],
        };
      }
      return reminder;
    }));
  };

  const updateCustomTime = (reminderId, timeId, time) => {
    setReminders(reminders.map(reminder => {
      if (reminder.id === reminderId) {
        return {
          ...reminder,
          customTimes: reminder.customTimes.map(t =>
            t.id === timeId ? { ...t, time } : t
          ),
        };
      }
      return reminder;
    }));
  };

  const removeCustomTime = (reminderId, timeId) => {
    setReminders(reminders.map(reminder => {
      if (reminder.id === reminderId) {
        return {
          ...reminder,
          customTimes: reminder.customTimes.filter(t => t.id !== timeId),
        };
      }
      return reminder;
    }));
  };

  const handleSetReminders = async () => {
    if (!userProfile) {
      Alert.alert('Error', 'User profile not found. Please set up your profile first.');
      return;
    }

    const activeReminders = reminders.filter(r => r.enabled);
    if (activeReminders.length === 0) {
      Alert.alert('Info', 'Please enable at least one reminder.');
      return;
    }

    try {
      // Schedule each reminder
      for (const reminder of activeReminders) {
        await scheduleReminder(reminder, userProfile);
      }

      // Save reminders
      await AsyncStorage.setItem('userReminders', JSON.stringify(activeReminders));

      Alert.alert(
        'Success!',
        `${activeReminders.length} reminder(s) have been set successfully.`,
        [
          {
            text: 'View Reminders',
            onPress: () => router.replace('/reminders'),
          },
          {
            text: 'Home',
            onPress: () => router.replace('/'),
            style: 'cancel',
          },
        ]
      );
    } catch (error) {
      console.error('Error scheduling reminders:', error);
      Alert.alert('Error', 'Failed to set reminders. Please try again.');
    }
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getMealTimes = () => {
    if (!userProfile) return {};
    return {
      breakfast: formatTime(userProfile.breakfastTime),
      lunch: formatTime(userProfile.lunchTime),
      dinner: formatTime(userProfile.dinnerTime),
    };
  };

  const mealTimes = getMealTimes();

  if (!extractedData) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Detected Details</Text>
        <Text style={styles.subtitle}>Review and set your medicine reminders</Text>
      </View>

      {/* Medicine Match Status */}
      {matchResult && (
        <TouchableOpacity
          style={[
            styles.matchCard,
            matchResult.isMatch ? styles.matchCardSuccess : styles.matchCardWarning,
          ]}
          onPress={() => setShowMatchModal(true)}
        >
          <Icon
            name={matchResult.isMatch ? 'check-circle' : 'warning'}
            size={24}
            color={matchResult.isMatch ? Colors.success : Colors.warning}
          />
          <View style={styles.matchContent}>
            <Text style={styles.matchTitle}>
              {matchResult.isMatch ? 'Medicine Matched!' : 'Medicine Mismatch'}
            </Text>
            <Text style={styles.matchSubtitle}>
              Prescription: {matchResult.prescriptionMedicine} • 
              Image: {matchResult.imageMedicine}
            </Text>
            <Text style={styles.matchConfidence}>
              Confidence: {matchResult.confidence} ({matchResult.matchPercentage})
            </Text>
          </View>
          <Icon name="chevron-right" size={24} color={Colors.textSecondary} />
        </TouchableOpacity>
      )}

      {/* Reminders List */}
      <View style={styles.remindersSection}>
        <Text style={styles.sectionTitle}>Set Reminders</Text>
        
        {reminders.map((reminder) => (
          <View key={reminder.id} style={styles.reminderCard}>
            {/* Header with Toggle */}
            <View style={styles.reminderHeader}>
              <View style={styles.medicineInfo}>
                <Icon name="medical-services" size={20} color={Colors.primary} />
                <Text style={styles.medicineName}>{reminder.medicine}</Text>
              </View>
              <Switch
                value={reminder.enabled}
                onValueChange={(value) => updateReminder(reminder.id, 'enabled', value)}
                trackColor={{ false: Colors.border, true: Colors.primary }}
                thumbColor={Colors.white}
              />
            </View>

            {/* Dosage Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Dosage</Text>
              <TextInput
                style={styles.input}
                value={reminder.dosage}
                onChangeText={(text) => updateReminder(reminder.id, 'dosage', text)}
                placeholder="Enter dosage"
                placeholderTextColor={Colors.textDisabled}
              />
            </View>

            {/* Schedule Type Selection */}
            <View style={styles.scheduleType}>
              <TouchableOpacity
                style={[
                  styles.typeButton,
                  reminder.scheduleType === 'meal' && styles.typeButtonActive,
                ]}
                onPress={() => updateReminder(reminder.id, 'scheduleType', 'meal')}
              >
                <Icon 
                  name="restaurant" 
                  size={16} 
                  color={reminder.scheduleType === 'meal' ? Colors.white : Colors.primary} 
                />
                <Text style={[
                  styles.typeButtonText,
                  reminder.scheduleType === 'meal' && styles.typeButtonTextActive,
                ]}>
                  Meal-based
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.typeButton,
                  reminder.scheduleType === 'custom' && styles.typeButtonActive,
                ]}
                onPress={() => updateReminder(reminder.id, 'scheduleType', 'custom')}
              >
                <Icon 
                  name="access-time" 
                  size={16} 
                  color={reminder.scheduleType === 'custom' ? Colors.white : Colors.primary} 
                />
                <Text style={[
                  styles.typeButtonText,
                  reminder.scheduleType === 'custom' && styles.typeButtonTextActive,
                ]}>
                  Custom Times
                </Text>
              </TouchableOpacity>
            </View>

            {/* Meal-based Timing */}
            {reminder.scheduleType === 'meal' && (
              <View style={styles.mealTimingSection}>
                <Text style={styles.label}>Select Meals</Text>
                <View style={styles.mealButtons}>
                  {[
                    { key: 'morning', label: 'Breakfast', time: mealTimes.breakfast },
                    { key: 'afternoon', label: 'Lunch', time: mealTimes.lunch },
                    { key: 'night', label: 'Dinner', time: mealTimes.dinner },
                  ].map((meal) => (
                    <TouchableOpacity
                      key={meal.key}
                      style={[
                        styles.mealButton,
                        reminder.mealTiming[meal.key] && styles.mealButtonActive,
                      ]}
                      onPress={() => toggleMealTiming(reminder.id, meal.key)}
                    >
                      <View style={styles.mealButtonContent}>
                        <Text style={[
                          styles.mealButtonText,
                          reminder.mealTiming[meal.key] && styles.mealButtonTextActive,
                        ]}>
                          {meal.label}
                        </Text>
                        <Text style={styles.mealTime}>{meal.time}</Text>
                      </View>
                      {reminder.mealTiming[meal.key] && (
                        <Icon name="check" size={16} color={Colors.white} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Food Relation */}
                <View style={styles.foodRelation}>
                  <Text style={styles.label}>Take medicine</Text>
                  <View style={styles.foodButtons}>
                    {['before', 'after', 'with'].map((relation) => (
                      <TouchableOpacity
                        key={relation}
                        style={[
                          styles.foodButton,
                          reminder.foodRelation === relation && styles.foodButtonActive,
                        ]}
                        onPress={() => updateReminder(reminder.id, 'foodRelation', relation)}
                      >
                        <Text style={[
                          styles.foodButtonText,
                          reminder.foodRelation === relation && styles.foodButtonTextActive,
                        ]}>
                          {relation.charAt(0).toUpperCase() + relation.slice(1)} food
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {/* Custom Times */}
            {reminder.scheduleType === 'custom' && (
              <View style={styles.customTimesSection}>
                <Text style={styles.label}>Custom Times</Text>
                {reminder.customTimes.map((customTime) => (
                  <View key={customTime.id} style={styles.customTimeRow}>
                    <TouchableOpacity
                      style={styles.timeButton}
                      onPress={() => {
                        setSelectedReminderId(reminder.id);
                        setShowTimePicker(customTime.id);
                      }}
                    >
                      <Icon name="access-time" size={20} color={Colors.primary} />
                      <Text style={styles.timeText}>
                        {formatTime(customTime.time)}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => removeCustomTime(reminder.id, customTime.id)}
                    >
                      <Icon name="delete" size={20} color={Colors.error} />
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity
                  style={styles.addTimeButton}
                  onPress={() => addCustomTime(reminder.id)}
                >
                  <Icon name="add" size={20} color={Colors.primary} />
                  <Text style={styles.addTimeText}>Add Custom Time</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Notes */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Notes (Optional)</Text>
              <TextInput
                style={[styles.input, styles.notesInput]}
                value={reminder.notes}
                onChangeText={(text) => updateReminder(reminder.id, 'notes', text)}
                placeholder="Additional instructions..."
                placeholderTextColor={Colors.textDisabled}
                multiline
                numberOfLines={3}
              />
            </View>
          </View>
        ))}
      </View>

      {/* Set Reminder Button */}
      <TouchableOpacity
        style={styles.setReminderButton}
        onPress={handleSetReminders}
      >
        <Icon name="notifications-active" size={24} color={Colors.white} />
        <Text style={styles.setReminderButtonText}>Set Reminders</Text>
      </TouchableOpacity>

      {/* Time Picker Modal */}
      {showTimePicker && (
        <Modal
          transparent={true}
          animationType="slide"
          visible={!!showTimePicker}
          onRequestClose={() => setShowTimePicker(null)}
        >
          <View style={styles.timePickerModal}>
            <View style={styles.timePickerContent}>
              <View style={styles.timePickerHeader}>
                <Text style={styles.timePickerTitle}>Select Time</Text>
                <TouchableOpacity onPress={() => setShowTimePicker(null)}>
                  <Icon name="close" size={24} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={reminders
                  .find(r => r.id === selectedReminderId)
                  ?.customTimes.find(t => t.id === showTimePicker)?.time || new Date()}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => {
                  if (date && selectedReminderId) {
                    updateCustomTime(selectedReminderId, showTimePicker, date);
                  }
                  if (Platform.OS === 'android') {
                    setShowTimePicker(null);
                  }
                }}
              />
              {Platform.OS === 'ios' && (
                <TouchableOpacity
                  style={styles.timePickerDone}
                  onPress={() => setShowTimePicker(null)}
                >
                  <Text style={styles.timePickerDoneText}>Done</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>
      )}

      {/* Match Result Modal */}
      <Modal
        visible={showMatchModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowMatchModal(false)}
      >
        <View style={styles.matchModal}>
          <View style={styles.matchModalContent}>
            <View style={styles.matchModalHeader}>
              <Icon
                name={matchResult?.isMatch ? 'check-circle' : 'warning'}
                size={48}
                color={matchResult?.isMatch ? Colors.success : Colors.warning}
              />
              <Text style={styles.matchModalTitle}>
                {matchResult?.isMatch ? 'Perfect Match!' : 'Attention Needed'}
              </Text>
            </View>
            
            <View style={styles.matchDetails}>
              <MatchDetailRow
                label="Prescription Medicine"
                value={matchResult?.prescriptionMedicine}
                icon="description"
              />
              <MatchDetailRow
                label="Medicine Image"
                value={matchResult?.imageMedicine}
                icon="medical-services"
              />
              <MatchDetailRow
                label="Match Confidence"
                value={`${matchResult?.confidence} (${matchResult?.matchPercentage})`}
                icon="verified"
              />
              <MatchDetailRow
                label="Status"
                value={matchResult?.isMatch ? 'Verified ✓' : 'Needs Review ✗'}
                icon={matchResult?.isMatch ? 'check' : 'error'}
                valueColor={matchResult?.isMatch ? Colors.success : Colors.warning}
              />
            </View>

            <Text style={styles.matchAdvice}>
              {matchResult?.isMatch 
                ? 'The medicine name matches perfectly! You can proceed with setting reminders.'
                : 'The medicine names do not match. Please verify with your doctor before proceeding.'
              }
            </Text>

            <TouchableOpacity
              style={styles.matchModalButton}
              onPress={() => setShowMatchModal(false)}
            >
              <Text style={styles.matchModalButtonText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function MatchDetailRow({ label, value, icon, valueColor }) {
  return (
    <View style={styles.matchDetailRow}>
      <View style={styles.matchDetailLabel}>
        <Icon name={icon} size={16} color={Colors.textSecondary} />
        <Text style={styles.matchDetailLabelText}>{label}</Text>
      </View>
      <Text style={[styles.matchDetailValue, { color: valueColor || Colors.textPrimary }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    ...Shadows.small,
  },
  title: {
    ...Typography.h2,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    ...Typography.body2,
    color: Colors.textSecondary,
  },
  matchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: Spacing.lg,
    padding: Spacing.md,
    borderRadius: BorderRadius.medium,
    ...Shadows.small,
  },
  matchCardSuccess: {
    backgroundColor: `${Colors.success}10`,
    borderLeftWidth: 4,
    borderLeftColor: Colors.success,
  },
  matchCardWarning: {
    backgroundColor: `${Colors.warning}10`,
    borderLeftWidth: 4,
    borderLeftColor: Colors.warning,
  },
  matchContent: {
    flex: 1,
    marginHorizontal: Spacing.md,
  },
  matchTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  matchSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  matchConfidence: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  remindersSection: {
    padding: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
  },
  reminderCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.large,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  reminderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  medicineInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  medicineName: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginLeft: Spacing.sm,
  },
  inputGroup: {
    marginBottom: Spacing.md,
  },
  label: {
    ...Typography.body2,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    fontWeight: '500',
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.medium,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Typography.body1,
    color: Colors.textPrimary,
  },
  notesInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  scheduleType: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.medium,
    padding: Spacing.xs,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.sm,
    borderRadius: BorderRadius.small,
  },
  typeButtonActive: {
    backgroundColor: Colors.primary,
  },
  typeButtonText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  typeButtonTextActive: {
    color: Colors.white,
    fontWeight: '500',
  },
  mealTimingSection: {
    marginBottom: Spacing.md,
  },
  mealButtons: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  mealButton: {
    flex: 1,
    marginHorizontal: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.medium,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mealButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  mealButtonContent: {
    alignItems: 'center',
  },
  mealButtonText: {
    ...Typography.body2,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  mealButtonTextActive: {
    color: Colors.white,
  },
  mealTime: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  foodRelation: {
    marginBottom: Spacing.md,
  },
  foodButtons: {
    flexDirection: 'row',
  },
  foodButton: {
    flex: 1,
    marginHorizontal: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.medium,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  foodButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  foodButtonText: {
    ...Typography.body2,
    color: Colors.textPrimary,
  },
  foodButtonTextActive: {
    color: Colors.white,
    fontWeight: '500',
  },
  customTimesSection: {
    marginBottom: Spacing.md,
  },
  customTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.medium,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  timeButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeText: {
    ...Typography.body1,
    color: Colors.textPrimary,
    marginLeft: Spacing.sm,
  },
  addTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.medium,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
  },
  addTimeText: {
    ...Typography.body1,
    color: Colors.primary,
    marginLeft: Spacing.sm,
    fontWeight: '500',
  },
  setReminderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    margin: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: BorderRadius.pill,
    ...Shadows.medium,
  },
  setReminderButtonText: {
    ...Typography.button,
    color: Colors.white,
    marginLeft: Spacing.sm,
  },
  timePickerModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timePickerContent: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.large,
    padding: Spacing.lg,
    width: '90%',
    maxWidth: 400,
  },
  timePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  timePickerTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  timePickerDone: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.medium,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  timePickerDoneText: {
    ...Typography.button,
    color: Colors.white,
  },
  matchModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  matchModalContent: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xlarge,
    padding: Spacing.xl,
    width: '90%',
    maxWidth: 400,
    ...Shadows.large,
  },
  matchModalHeader: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  matchModalTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
    marginTop: Spacing.md,
  },
  matchDetails: {
    marginBottom: Spacing.lg,
  },
  matchDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  matchDetailLabel: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  matchDetailLabelText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  matchDetailValue: {
    ...Typography.body1,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  matchAdvice: {
    ...Typography.body1,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: 22,
  },
  matchModalButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  matchModalButtonText: {
    ...Typography.button,
    color: Colors.white,
  },
});