// app/index.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from './theme';

export default function WelcomeScreen() {
  const router = useRouter();

  useEffect(() => {
    checkExistingProfile();
  }, []);

  const checkExistingProfile = async () => {
    try {
      const profile = await AsyncStorage.getItem('userProfile');
      if (profile) {
        // User already has profile, skip to upload
        router.replace('/(screens)/prescription-upload');
      }
    } catch (error) {
      console.error('Error checking profile:', error);
    }
  };

  const handleGetStarted = () => {
    router.push('/(screens)/profile-setup');
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Icon name="medical-services" size={80} color={Colors.primary} />
          <Text style={styles.title}>MediRemind</Text>
          <Text style={styles.subtitle}>Your Personal Medicine Assistant</Text>
        </View>
      </View>

      <View style={styles.features}>
        <FeatureCard
          icon="person-add"
          title="Easy Setup"
          description="Create your profile in minutes with basic information"
        />
        <FeatureCard
          icon="upload-file"
          title="Upload Prescription"
          description="Simply take a photo of your prescription"
        />
        <FeatureCard
          icon="medical-information"
          title="Automatic Detection"
          description="AI-powered medicine name extraction"
        />
        <FeatureCard
          icon="notifications-active"
          title="Smart Reminders"
          description="Get timely notifications for your medicines"
        />
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.getStartedButton} onPress={handleGetStarted}>
          <Text style={styles.getStartedText}>Get Started</Text>
          <Icon name="arrow-forward" size={24} color={Colors.white} />
        </TouchableOpacity>
        
        <Text style={styles.privacyText}>
          By continuing, you agree to our Terms of Service and Privacy Policy
        </Text>
      </View>
    </ScrollView>
  );
}

function FeatureCard({ icon, title, description }) {
  return (
    <View style={styles.featureCard}>
      <View style={styles.featureIconContainer}>
        <Icon name={icon} size={32} color={Colors.primary} />
      </View>
      <Text style={styles.featureTitle}>{title}</Text>
      <Text style={styles.featureDescription}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingTop: Spacing.xxl * 2,
    paddingBottom: Spacing.xl,
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: BorderRadius.xlarge,
    borderBottomRightRadius: BorderRadius.xlarge,
    ...Shadows.medium,
  },
  logoContainer: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  title: {
    ...Typography.h1,
    color: Colors.primary,
    marginTop: Spacing.md,
  },
  subtitle: {
    ...Typography.body1,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  features: {
    padding: Spacing.lg,
  },
  featureCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.large,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadows.small,
    alignItems: 'center',
  },
  featureIconContainer: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.round,
    backgroundColor: `${Colors.primary}10`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  featureTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  featureDescription: {
    ...Typography.body2,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  footer: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  getStartedButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.medium,
  },
  getStartedText: {
    ...Typography.button,
    color: Colors.textInverse,
    marginRight: Spacing.sm,
  },
  privacyText: {
    ...Typography.caption,
    color: Colors.textDisabled,
    textAlign: 'center',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
});