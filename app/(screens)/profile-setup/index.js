// app/(screens)/profile-setup/index.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../theme';




export default function ProfileSetupScreen() {
  const router = useRouter();
  
  const [profile, setProfile] = useState({
    fullName: '',
    contactNumber: '',
    dateOfBirth: new Date(Date.now() - 30 * 365 * 24 * 60 * 60 * 1000), // 30 years ago
    gender: '',
    breakfastTime: new Date(0, 0, 0, 8, 0), // 8:00 AM
    lunchTime: new Date(0, 0, 0, 13, 0),    // 1:00 PM
    dinnerTime: new Date(0, 0, 0, 20, 0),   // 8:00 PM
  });

  const [showPicker, setShowPicker] = useState({
    dob: false,
    breakfast: false,
    lunch: false,
    dinner: false,
  });

  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date) => {
    return date.toLocaleDateString();
  };

  const handlePickerChange = (event, selectedDate, field) => {
    const currentDate = selectedDate || profile[field];
    
    if (Platform.OS === 'android') {
      setShowPicker({ ...showPicker, [field]: false });
    }
    
    if (selectedDate) {
      setProfile({ ...profile, [field]: currentDate });
    }
  };

  const validateForm = () => {
    if (!profile.fullName.trim()) {
      Alert.alert('Error', 'Please enter your full name');
      return false;
    }
    
    if (!profile.contactNumber.trim()) {
      Alert.alert('Error', 'Please enter your contact number');
      return false;
    }
    
    if (!profile.gender) {
      Alert.alert('Error', 'Please select your gender');
      return false;
    }
    
    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      await AsyncStorage.setItem('userProfile', JSON.stringify({
        ...profile,
        dateOfBirth: profile.dateOfBirth.toISOString(),
        breakfastTime: profile.breakfastTime.toISOString(),
        lunchTime: profile.lunchTime.toISOString(),
        dinnerTime: profile.dinnerTime.toISOString(),
      }));

      Alert.alert(
        'Success',
        'Profile saved successfully!',
        [
          {
            text: 'Continue',
            onPress: () => router.push('/(screens)/prescription-upload'),
          },
        ]
      );
    } catch (error) {
      console.error('Error saving profile:', error);
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Set up Profile</Text>
        <Text style={styles.subtitle}>Personal Information</Text>
      </View>

      <View style={styles.form}>
        {/* Full Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            Full Name <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.inputContainer}>
            <Icon name="person" size={20} color={Colors.textDisabled} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor={Colors.textDisabled}
              value={profile.fullName}
              onChangeText={(text) => setProfile({ ...profile, fullName: text })}
              autoCapitalize="words"
            />
          </View>
        </View>

        {/* Contact Number */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            Contact Number <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.inputContainer}>
            <Icon name="phone" size={20} color={Colors.textDisabled} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter contact number"
              placeholderTextColor={Colors.textDisabled}
              value={profile.contactNumber}
              onChangeText={(text) => setProfile({ ...profile, contactNumber: text })}
              keyboardType="phone-pad"
            />
          </View>
        </View>

        {/* Date of Birth */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Date of Birth</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowPicker({ ...showPicker, dob: true })}
          >
            <Icon name="calendar-today" size={20} color={Colors.textDisabled} />
            <Text style={styles.pickerText}>{formatDate(profile.dateOfBirth)}</Text>
            <Icon name="keyboard-arrow-down" size={24} color={Colors.textDisabled} />
          </TouchableOpacity>
          {showPicker.dob && (
            <DateTimePicker
              value={profile.dateOfBirth}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              maximumDate={new Date()}
              onChange={(event, date) => handlePickerChange(event, date, 'dateOfBirth')}
            />
          )}
        </View>

        {/* Gender */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            Gender <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.genderContainer}>
            {[
              { value: 'male', label: 'Male', icon: 'male' },
              { value: 'female', label: 'Female', icon: 'female' },
              { value: 'other', label: 'Others', icon: 'transgender' },
            ].map((gender) => (
              <TouchableOpacity
                key={gender.value}
                style={[
                  styles.genderButton,
                  profile.gender === gender.value && styles.genderButtonSelected,
                ]}
                onPress={() => setProfile({ ...profile, gender: gender.value })}
              >
                <Icon
                  name={gender.icon}
                  size={20}
                  color={profile.gender === gender.value ? Colors.white : Colors.primary}
                />
                <Text
                  style={[
                    styles.genderText,
                    profile.gender === gender.value && styles.genderTextSelected,
                  ]}
                >
                  {gender.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Meal Timings Section */}
        <View style={styles.sectionHeader}>
          <Icon name="access-time" size={24} color={Colors.primary} />
          <Text style={styles.sectionTitle}>Default Meal Timings</Text>
        </View>

        {[
          { key: 'breakfastTime', label: 'Breakfast Time', icon: 'free-breakfast', defaultValue: '8:00 AM' },
          { key: 'lunchTime', label: 'Lunch Time', icon: 'lunch-dining', defaultValue: '1:00 PM' },
          { key: 'dinnerTime', label: 'Dinner Time', icon: 'dinner-dining', defaultValue: '8:00 PM' },
        ].map((meal) => (
          <View key={meal.key} style={styles.inputGroup}>
            <Text style={styles.label}>{meal.label}</Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => setShowPicker({ ...showPicker, [meal.key]: true })}
            >
              <Icon name={meal.icon} size={20} color={Colors.textDisabled} />
              <Text style={styles.pickerText}>{formatTime(profile[meal.key])}</Text>
              <Icon name="keyboard-arrow-down" size={24} color={Colors.textDisabled} />
            </TouchableOpacity>
            {showPicker[meal.key] && (
              <DateTimePicker
                value={profile[meal.key]}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => handlePickerChange(event, date, meal.key)}
              />
            )}
          </View>
        ))}

        {/* Save Button */}
        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>Save & Continue</Text>
          <Icon name="arrow-forward" size={24} color={Colors.white} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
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
  form: {
    padding: Spacing.lg,
  },
  inputGroup: {
    marginBottom: Spacing.lg,
  },
  label: {
    ...Typography.body1,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    fontWeight: '500',
  },
  required: {
    color: Colors.error,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.medium,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
  },
  inputIcon: {
    marginRight: Spacing.sm,
  },
  input: {
    flex: 1,
    paddingVertical: Spacing.md,
    ...Typography.body1,
    color: Colors.textPrimary,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.medium,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  pickerText: {
    flex: 1,
    marginLeft: Spacing.sm,
    ...Typography.body1,
    color: Colors.textPrimary,
  },
  genderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  genderButton: {
    flex: 1,
    marginHorizontal: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.medium,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  genderButtonSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  genderText: {
    marginLeft: Spacing.xs,
    ...Typography.body1,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  genderTextSelected: {
    color: Colors.white,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginLeft: Spacing.sm,
  },
  saveButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xl,
    ...Shadows.medium,
  },
  saveButtonText: {
    ...Typography.button,
    color: Colors.white,
    marginRight: Spacing.sm,
  },
});