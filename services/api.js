// services/api.js
import axios from 'axios';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Update this to match your backend URL
// For local development with Expo Go:
// - iOS simulator: http://localhost:8000
// - Android emulator: http://10.0.2.2:8000
// - Physical device: Use your computer's IP address
const API_BASE_URL = 'http://192.168.1.100:8000'; // Change this to your actual backend URL

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for debugging
api.interceptors.request.use(
  (config) => {
    console.log('API Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for debugging
api.interceptors.response.use(
  (response) => {
    console.log('API Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error.response?.status, error.config?.url, error.message);
    return Promise.reject(error);
  }
);

/**
 * Upload image to backend for processing
 * @param {string} imageUri - Local URI of the image
 * @param {string} type - 'prescription' or 'medicine'
 * @param {function} onProgress - Progress callback
 */
export const uploadImageToBackend = async (imageUri, type, onProgress = null) => {
  try {
    console.log(`Uploading ${type} image:`, imageUri);

    // For demo purposes, return mock data
    // Remove this in production
    if (__DEV__) {
      console.log('Using mock data for development');
      return getMockResponse(type);
    }

    // Get file info
    const fileInfo = await FileSystem.getInfoAsync(imageUri);
    if (!fileInfo.exists) {
      throw new Error('Image file not found');
    }

    // Create form data
    const formData = new FormData();
    
    // Extract filename from URI
    const filename = imageUri.split('/').pop();
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    // Append file
    formData.append('image', {
      uri: imageUri,
      name: filename,
      type,
    });
    
    formData.append('type', type);
    formData.append('timestamp', Date.now().toString());

    // Upload with progress tracking
    const response = await api.post('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress) {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(percentCompleted);
        }
      },
    });

    console.log(`Upload response for ${type}:`, response.data);
    return response.data;
  } catch (error) {
    console.error(`Error uploading ${type} image:`, error);
    
    // For demo purposes, return mock data on error
    if (__DEV__) {
      console.log('Falling back to mock data');
      return getMockResponse(type);
    }
    
    throw error;
  }
};

/**
 * Compare medicine names from prescription and image
 */
// services/api.js - Updated for OCR integration

// Upload both images at once
export const uploadBothImages = async (prescriptionImageUri, medicineImageUri = null) => {
  const formData = new FormData();
  
  // Add prescription image
  const prescriptionFile = {
    uri: prescriptionImageUri,
    type: 'image/jpeg',
    name: 'prescription.jpg',
  };
  formData.append('prescription', prescriptionFile);
  
  // Add medicine image if provided
  if (medicineImageUri) {
    const medicineFile = {
      uri: medicineImageUri,
      type: 'image/jpeg',
      name: 'medicine.jpg',
    };
    formData.append('medicine', medicineFile);
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}/upload/both`, {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    
    return await response.json();
  } catch (error) {
    console.error('Error uploading both images:', error);
    throw error;
  }
};

// Compare medicines
export const compareMedicines = async (prescriptionMedicine, imageMedicine) => {
  try {
    const response = await fetch(`${API_BASE_URL}/compare`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prescription_medicine: prescriptionMedicine,
        image_medicine: imageMedicine,
      }),
    });
    
    return await response.json();
  } catch (error) {
    console.error('Error comparing medicines:', error);
    throw error;
  }
};

/**
 * Schedule reminders on backend
 */
export const scheduleRemindersOnBackend = async (reminders) => {
  try {
    const response = await api.post('/reminders/schedule', { reminders });
    return response.data;
  } catch (error) {
    console.error('Error scheduling reminders:', error);
    
    // Mock response for development
    if (__DEV__) {
      return {
        success: true,
        message: 'Reminders scheduled successfully (mock)',
        reminder_ids: reminders.map(r => r.id),
      };
    }
    
    throw error;
  }
};

/**
 * Get user's scheduled reminders from backend
 */
export const getUserReminders = async (userId) => {
  try {
    const response = await api.get(`/reminders/user/${userId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching reminders:', error);
    
    // Mock data for development
    if (__DEV__) {
      return {
        success: true,
        reminders: [
          {
            id: 'rem_1',
            medicine: 'Paracetamol',
            dosage: '500mg',
            time: '08:00 AM',
            frequency: 'daily',
            enabled: true,
          },
        ],
      };
    }
    
    throw error;
  }
};

/**
 * Delete a scheduled reminder
 */
export const deleteReminder = async (reminderId) => {
  try {
    const response = await api.delete(`/reminders/${reminderId}`);
    return response.data;
  } catch (error) {
    console.error('Error deleting reminder:', error);
    
    // Mock response for development
    if (__DEV__) {
      return {
        success: true,
        message: 'Reminder deleted successfully (mock)',
      };
    }
    
    throw error;
  }
};

// Mock response for development
const getMockResponse = (type) => {
  if (type === 'prescription') {
    return {
      success: true,
      message: 'Prescription processed successfully (mock)',
      data: {
        medicines: [
          {
            medicine: 'Paracetamol',
            dosage: '500mg',
            timing: 'morning, afternoon, night',
            frequency: 'Every 4-6 hours',
            instructions: 'Take after food',
          },
          {
            medicine: 'Amoxicillin',
            dosage: '500mg',
            timing: 'morning, night',
            frequency: 'Twice daily',
            instructions: 'Take with food',
          },
        ],
      },
      processed_image: 'https://example.com/processed.jpg',
    };
  } else {
    return {
      success: true,
      message: 'Medicine image processed successfully (mock)',
      data: {
        medicine_name: 'Paracetamol - 500',
        confidence: 'High',
        dosage: '500mg',
        manufacturer: 'Generic',
      },
    };
  }
};

// Health check
export const healthCheck = async () => {
  try {
    const response = await api.get('/health');
    return response.data;
  } catch (error) {
    console.error('Health check failed:', error);
    return { status: 'unavailable', error: error.message };
  }
};

export default api;