// app/(screens)/prescription-upload/index.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../theme';


export default function PrescriptionUploadScreen() {
  const router = useRouter();
  const [prescriptionImage, setPrescriptionImage] = useState(null);
  const [medicineImage, setMedicineImage] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [activeUploadType, setActiveUploadType] = useState('prescription');
  const [isLoading, setIsLoading] = useState(false);

  const requestPermissions = async () => {
    if (Platform.OS !== 'web') {
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: libraryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (cameraStatus !== 'granted' || libraryStatus !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Sorry, we need camera and gallery permissions to make this work!',
          [{ text: 'OK' }]
        );
        return false;
      }
    }
    return true;
  };

  const pickImage = async (type) => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      let result;
      if (type === 'camera') {
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: true,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: true,
        });
      }

      if (!result.canceled) {
        const image = result.assets[0];
        
        if (activeUploadType === 'prescription') {
          setPrescriptionImage({
            uri: image.uri,
            base64: image.base64,
            width: image.width,
            height: image.height,
          });
        } else {
          setMedicineImage({
            uri: image.uri,
            base64: image.base64,
            width: image.width,
            height: image.height,
          });
        }
        
        setShowUploadModal(false);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const showUploadOptions = (type) => {
    setActiveUploadType(type);
    setShowUploadModal(true);
  };

  const handleNext = async () => {
    if (!prescriptionImage) {
      Alert.alert('Required', 'Please upload a prescription image to continue.');
      return;
    }

    setIsLoading(true);
    
    try {
      // Save images temporarily
      if (prescriptionImage) {
        await AsyncStorage.setItem('prescriptionImage', JSON.stringify(prescriptionImage));
      }
      if (medicineImage) {
        await AsyncStorage.setItem('medicineImage', JSON.stringify(medicineImage));
      }

      router.push({
        pathname: '/(screens)/upload-confirmation',
        params: { 
          imageType: 'prescription',
          hasMedicineImage: !!medicineImage 
        }
      });
    } catch (error) {
      console.error('Error saving images:', error);
      Alert.alert('Error', 'Failed to save images. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const UploadCard = ({ type, image, onPress }) => {
    const isPrescription = type === 'prescription';
    const hasImage = isPrescription ? prescriptionImage : medicineImage;
    
    return (
      <TouchableOpacity
        style={[
          styles.uploadCard,
          hasImage && styles.uploadCardSelected,
        ]}
        onPress={() => showUploadOptions(type)}
        disabled={isLoading}
      >
        <View style={styles.uploadIconContainer}>
          <Icon
            name={isPrescription ? 'upload-file' : 'medical-services'}
            size={48}
            color={hasImage ? Colors.success : Colors.primary}
          />
          {hasImage && (
            <View style={styles.uploadCheckmark}>
              <Icon name="check-circle" size={20} color={Colors.success} />
            </View>
          )}
        </View>
        <Text style={styles.uploadTitle}>
          {isPrescription ? 'Prescription' : 'Medicine'}
        </Text>
        <Text style={styles.uploadSubtitle}>
          {isPrescription ? 'Upload prescription image' : 'Upload medicine image (optional)'}
        </Text>
        
        {hasImage && (
          <View style={styles.previewThumbnail}>
            <Image 
              source={{ uri: hasImage.uri }} 
              style={styles.thumbnailImage}
              resizeMode="cover"
            />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>Upload Prescription</Text>
          <Text style={styles.subtitle}>Click below to upload images</Text>
        </View>

        <View style={styles.uploadSection}>
          <UploadCard type="prescription" />
          <UploadCard type="medicine" />
        </View>

        {/* Preview Section */}
        {(prescriptionImage || medicineImage) && (
          <View style={styles.previewSection}>
            <Text style={styles.previewTitle}>Preview</Text>
            <View style={styles.previewContainer}>
              {prescriptionImage && (
                <View style={styles.previewItem}>
                  <Image 
                    source={{ uri: prescriptionImage.uri }} 
                    style={styles.previewImage}
                    resizeMode="contain"
                  />
                  <Text style={styles.previewLabel}>Prescription</Text>
                </View>
              )}
              {medicineImage && (
                <View style={styles.previewItem}>
                  <Image 
                    source={{ uri: medicineImage.uri }} 
                    style={styles.previewImage}
                    resizeMode="contain"
                  />
                  <Text style={styles.previewLabel}>Medicine</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Instructions */}
        <View style={styles.instructions}>
          <Icon name="info" size={20} color={Colors.info} style={styles.infoIcon} />
          <Text style={styles.instructionsText}>
            • Ensure prescription is clear and well-lit{'\n'}
            • Include all medicine names and dosages{'\n'}
            • Medicine image helps verify accuracy{'\n'}
            • Both images will be processed securely
          </Text>
        </View>
      </ScrollView>

      {/* Next Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.nextButton,
            (!prescriptionImage || isLoading) && styles.nextButtonDisabled,
          ]}
          onPress={handleNext}
          disabled={!prescriptionImage || isLoading}
        >
          {isLoading ? (
            <Text style={styles.nextButtonText}>Processing...</Text>
          ) : (
            <>
              <Text style={styles.nextButtonText}>Next</Text>
              <Icon name="arrow-forward" size={24} color={Colors.white} />
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Upload Options Modal */}
      <Modal
        visible={showUploadModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowUploadModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowUploadModal(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Upload {activeUploadType === 'prescription' ? 'Prescription' : 'Medicine'}
              </Text>
              <TouchableOpacity onPress={() => setShowUploadModal(false)}>
                <Icon name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalOptions}>
              <TouchableOpacity
                style={styles.modalOption}
                onPress={() => pickImage('gallery')}
              >
                <View style={styles.modalOptionIcon}>
                  <Icon name="photo-library" size={32} color={Colors.primary} />
                </View>
                <Text style={styles.modalOptionTitle}>Gallery</Text>
                <Text style={styles.modalOptionSubtitle}>Choose from your photos</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalOption}
                onPress={() => pickImage('camera')}
              >
                <View style={styles.modalOptionIcon}>
                  <Icon name="photo-camera" size={32} color={Colors.primary} />
                </View>
                <Text style={styles.modalOptionTitle}>Camera</Text>
                <Text style={styles.modalOptionSubtitle}>Take a new photo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 100, // Space for button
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
  uploadSection: {
    padding: Spacing.lg,
  },
  uploadCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.large,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    ...Shadows.small,
  },
  uploadCardSelected: {
    borderColor: Colors.success,
    borderStyle: 'solid',
  },
  uploadIconContainer: {
    position: 'relative',
    marginBottom: Spacing.md,
  },
  uploadCheckmark: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.round,
  },
  uploadTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  uploadSubtitle: {
    ...Typography.body2,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  previewThumbnail: {
    marginTop: Spacing.md,
    width: 100,
    height: 100,
    borderRadius: BorderRadius.medium,
    overflow: 'hidden',
    ...Shadows.small,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  previewSection: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  previewTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  previewContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  previewItem: {
    flex: 1,
    marginHorizontal: Spacing.sm,
    alignItems: 'center',
  },
  previewImage: {
    width: 150,
    height: 150,
    borderRadius: BorderRadius.medium,
    backgroundColor: Colors.surface,
    marginBottom: Spacing.sm,
  },
  previewLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  instructions: {
    flexDirection: 'row',
    backgroundColor: `${Colors.info}10`,
    borderRadius: BorderRadius.medium,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  infoIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  instructionsText: {
    flex: 1,
    ...Typography.body2,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    ...Shadows.medium,
  },
  nextButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextButtonDisabled: {
    backgroundColor: Colors.inactive,
  },
  nextButtonText: {
    ...Typography.button,
    color: Colors.white,
    marginRight: Spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xlarge,
    borderTopRightRadius: BorderRadius.xlarge,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  modalOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalOption: {
    flex: 1,
    marginHorizontal: Spacing.sm,
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.large,
    ...Shadows.small,
  },
  modalOptionIcon: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.round,
    backgroundColor: `${Colors.primary}10`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  modalOptionTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  modalOptionSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});