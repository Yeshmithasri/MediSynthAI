// app/_layout.js
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../components/ThemeContext';
import { NotificationProvider } from '../services/NotificationService';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <NotificationProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: {
                backgroundColor: '#4A6FA5',
              },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: {
                fontWeight: '600',
              },
              contentStyle: {
                backgroundColor: '#F5F7FA',
              },
            }}
          >
            <Stack.Screen 
              name="index" 
              options={{ 
                title: 'Medicine Reminder',
                headerShown: false 
              }} 
            />
            <Stack.Screen 
              name="(screens)/profile-setup/index" 
              options={{ title: 'Profile Setup' }} 
            />
            <Stack.Screen 
              name="(screens)/prescription-upload/index" 
              options={{ title: 'Upload Prescription' }} 
            />
            <Stack.Screen 
              name="(screens)/upload-confirmation/index" 
              options={{ title: 'Confirm Upload' }} 
            />
            <Stack.Screen 
              name="(screens)/medicine-detection/index" 
              options={{ title: 'Set Reminders' }} 
            />
          </Stack>
        </NotificationProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}