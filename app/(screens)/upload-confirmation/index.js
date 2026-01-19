// app/(screens)/upload-confirmation/index.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../theme';


export default function UploadConfirmationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { imageType, hasMedicineImage } = params;

  const [prescriptionImage, setPrescriptionImage] = useState(null);
  const [medicineImage, setMedicineImage] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [extractedData, setExtractedData] = useState(null);

  useEffect(() => {
    loadImages();
  }, []);

  const loadImages = async () => {
    try {
      const prescriptionData = await AsyncStorage.getItem('prescriptionImage');
      if (prescriptionData) {
        setPrescriptionImage(JSON.parse(prescriptionData));
      }

      const medicineData = await AsyncStorage.getItem('medicineImage');
      if (medicineData) {
        setMedicineImage(JSON.parse(medicineData));
      }
    } catch (error) {
      console.error('Error loading images:', error);
    }
  };

  const handleUpload = async () => {
    if (!prescriptionImage) {
      Alert.alert('Error', 'No prescription image found.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 300);

      // Upload prescription to backend
      const prescriptionResult = await uploadImageToBackend(
        prescriptionImage.uri,
        'prescription',
        (progress) => {
          setUploadProgress(progress);
        }
      );

      clearInterval(progressInterval);
      setUploadProgress(100);

      let medicineResult = null;
      if (medicineImage) {
        // Upload medicine image
        medicineResult = await uploadImageToBackend(
          medicineImage.uri,
          'medicine'
        );
      }

      // Combine results
      const combinedData = {
        prescription: prescriptionResult,
        medicine: medicineResult,
        matchResult: medicineResult ? compareMedicines(
          prescriptionResult.medicines,
          medicineResult.medicine_name
        ) : null,
      };

      setExtractedData(combinedData);

      // Save results
      await AsyncStorage.setItem('extractedData', JSON.stringify(combinedData));

      Alert.alert(
        'Success!',
        'Images processed successfully. Extracted medicine details.',
        [
          {
            text: 'Continue',
            onPress: () => {
              router.push({
                pathname: '/(screens)/medicine-detection',
                params: { hasExtractedData: true }
              });
            },
          },
        ]
      );

    } catch (error) {
      console.error('Upload error:', error);
      Alert.alert('Error', 'Failed to process images. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const compareMedicines = (prescriptionMeds, imageMedicine) => {
    if (!prescriptionMeds || !imageMedicine) return null;

    const prescriptionMedicine = prescriptionMeds[0]?.medicine || '';
    const normalizedPrescription = prescriptionMedicine.toLowerCase();
    const normalizedImage = imageMedicine.toLowerCase();

    // Simple comparison (you can enhance this)
    const isMatch = normalizedPrescription.includes(normalizedImage) ||
                   normalizedImage.includes(normalizedPrescription);

    return {
      isMatch,
      prescriptionMedicine,
      imageMedicine,
      confidence: isMatch ? 'High' : 'Low',
      matchPercentage: isMatch ? '85%' : '30%',
    };
  };

  const handleBack = () => {
    router.back();
  };

  if (!prescriptionImage) {
    return (
      <View style={styles.container}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Confirm Upload</Text>
        <Text style={styles.subtitle}>Review and process your images</Text>
      </View>

      <View style={styles.content}>
        {/* Image Preview */}
        <View style={styles.previewSection}>
          <Text style={styles.sectionTitle}>Preview</Text>
          <View style={styles.imagesContainer}>
            <ImageCard
              image={prescriptionImage}
              label="Prescription"
              type="primary"
            />
            {medicineImage && (
              <ImageCard
                image={medicineImage}
                label="Medicine"
                type="secondary"
              />
            )}
          </View>
        </View>

        {/* Upload Progress */}
        {isUploading && (
          <View style={styles.progressSection}>
            <Text style={styles.sectionTitle}>Processing Images</Text>
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View 
                  style={[
                    styles.progressFill, 
                    { width: `${uploadProgress}%` }
                  ]} 
                />
              </View>
              <Text style={styles.progressText}>{uploadProgress}%</Text>
            </View>
            <Text style={styles.progressSubtitle}>
              Extracting medicine information...
            </Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            disabled={isUploading}
          >
            <Icon name="arrow-back" size={20} color={Colors.primary} />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.uploadButton,
              isUploading && styles.uploadButtonDisabled,
            ]}
            onPress={handleUpload}
            disabled={isUploading}
          >
            {isUploading ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <>
                <Icon name="cloud-upload" size={24} color={Colors.white} />
                <Text style={styles.uploadButtonText}>Upload & Process</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Processing Info */}
        <View style={styles.infoSection}>
          <Icon name="info" size={20} color={Colors.info} />
          <Text style={styles.infoText}>
            • AI-powered medicine extraction{'\n'}
            • Secure image processing{'\n'}
            • Automatic timing suggestions{'\n'}
            • Ready for reminder setup
          </Text>
        </View>
      </View>
    </View>
  );
}

function ImageCard({ image, label, type }) {
  return (
    <View style={styles.imageCard}>
      <View style={[
        styles.imageContainer,
        type === 'primary' ? styles.primaryBorder : styles.secondaryBorder
      ]}>
        <Image
          source={{ uri: image.uri }}
          style={styles.image}
          resizeMode="contain"
        />
      </View>
      <View style={styles.imageLabel}>
        <Icon
          name={type === 'primary' ? 'description' : 'medical-services'}
          size={16}
          color={type === 'primary' ? Colors.primary : Colors.secondary}
        />
        <Text style={[
          styles.imageLabelText,
          type === 'primary' ? styles.primaryText : styles.secondaryText
        ]}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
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
  content: {
    flex: 1,
    padding: Spacing.lg,
  },
  previewSection: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  imagesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  imageCard: {
    flex: 1,
    marginHorizontal: Spacing.sm,
    alignItems: 'center',
  },
  imageContainer: {
    width: 160,
    height: 200,
    borderRadius: BorderRadius.medium,
    borderWidth: 2,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    marginBottom: Spacing.sm,
  },
  primaryBorder: {
    borderColor: Colors.primary,
  },
  secondaryBorder: {
    borderColor: Colors.secondary,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageLabel: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imageLabelText: {
    ...Typography.body2,
    fontWeight: '500',
    marginLeft: Spacing.xs,
  },
  primaryText: {
    color: Colors.primary,
  },
  secondaryText: {
    color: Colors.secondary,
  },
  progressSection: {
    marginBottom: Spacing.xl,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.border,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginRight: Spacing.md,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.success,
    borderRadius: BorderRadius.pill,
  },
  progressText: {
    ...Typography.body1,
    color: Colors.textPrimary,
    fontWeight: '600',
    minWidth: 40,
  },
  progressSubtitle: {
    ...Typography.body2,
    color: Colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.medium,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  backButtonText: {
    ...Typography.body1,
    color: Colors.primary,
    fontWeight: '500',
    marginLeft: Spacing.sm,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.medium,
    ...Shadows.medium,
  },
  uploadButtonDisabled: {
    backgroundColor: Colors.inactive,
  },
  uploadButtonText: {
    ...Typography.body1,
    color: Colors.white,
    fontWeight: '600',
    marginLeft: Spacing.sm,
  },
  infoSection: {
    flexDirection: 'row',
    backgroundColor: `${Colors.info}10`,
    borderRadius: BorderRadius.medium,
    padding: Spacing.md,
  },
  infoText: {
    flex: 1,
    ...Typography.body2,
    color: Colors.textSecondary,
    marginLeft: Spacing.md,
    lineHeight: 20,
  },
});