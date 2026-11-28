import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { SupportedLanguage } from '../types/database';

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം' },
  { code: 'tulu', label: 'Tulu', nativeLabel: 'ತುಳು' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
];

const resources = {
  en: {
    translation: {
      nav: {
        dashboard: 'Dashboard',
        doctors: 'Find Doctors',
        services: 'Medical Services',
        book: 'Book Appointment',
        appointments: 'My Appointments',
        records: 'Health Records',
        assistant: 'AI Assistant',
        settings: 'Settings',
        help: 'Help & Support',
        logout: 'Logout',
      },
      common: {
        searchPlaceholder: 'Search doctors, services...',
        dpdpTitle: 'Your Data is Safe',
        dpdpSubtitle: 'Designed with DPDP Act 2023 principles',
        notifications: 'Notifications',
        noNotifications: 'No notifications yet',
      },
    },
  },
  kn: {
    translation: {
      nav: {
        dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
        doctors: 'ವೈದ್ಯರನ್ನು ಹುಡುಕಿ',
        services: 'ವೈದ್ಯಕೀಯ ಸೇವೆಗಳು',
        book: 'ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ',
        appointments: 'ನನ್ನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್‌ಗಳು',
        records: 'ಆರೋಗ್ಯ ದಾಖಲೆಗಳು',
        assistant: 'AI ಸಹಾಯಕ',
        settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
        help: 'ಸಹಾಯ ಮತ್ತು ಬೆಂಬಲ',
        logout: 'ಲಾಗ್ ಔಟ್',
      },
      common: {
        searchPlaceholder: 'ವೈದ್ಯರು, ಸೇವೆಗಳನ್ನು ಹುಡುಕಿ...',
        dpdpTitle: 'ನಿಮ್ಮ ಡೇಟಾ ಸುರಕ್ಷಿತವಾಗಿದೆ',
        dpdpSubtitle: 'DPDP ಕಾಯ್ದೆ 2023 ತತ್ವಗಳೊಂದಿಗೆ ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ',
        notifications: 'ಅಧಿಸೂಚನೆಗಳು',
        noNotifications: 'ಯಾವುದೇ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ',
      },
    },
  },
  ml: {
    translation: {
      nav: {
        dashboard: 'ഡാഷ്‌ബോർഡ്',
        doctors: 'ഡോക്ടർമാരെ കണ്ടെത്തുക',
        services: 'മെഡിക്കൽ സേവനങ്ങൾ',
        book: 'അപ്പോയിന്റ്‌മെന്റ് ബുക്ക് ചെയ്യുക',
        appointments: 'എന്റെ അപ്പോയിന്റ്‌മെന്റുകൾ',
        records: 'ആരോഗ്യ രേഖകൾ',
        assistant: 'AI അസിസ്റ്റന്റ്',
        settings: 'ക്രമീകരണങ്ങൾ',
        help: 'സഹായവും പിന്തുണയും',
        logout: 'ലോഗൗട്ട്',
      },
      common: {
        searchPlaceholder: 'ഡോക്ടർമാർ, സേവനങ്ങൾ തിരയുക...',
        dpdpTitle: 'നിങ്ങളുടെ വിവരങ്ങൾ സുരക്ഷിതമാണ്',
        dpdpSubtitle: 'DPDP ആക്ട് 2023 തത്വങ്ങൾ പ്രകാരം രൂപകൽപ്പന ചെയ്തത്',
        notifications: 'അറിയിപ്പുകൾ',
        noNotifications: 'അറിയിപ്പുകളൊന്നുമില്ല',
      },
    },
  },
  tulu: {
    translation: {
      nav: {
        dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
        doctors: 'ಡಾಕ್ಟರ್‌ಲೆನ್ ನಾಡ್ಲೆ',
        services: 'ವೈದ್ಯಕೀಯ ಸೇವೆಲು',
        book: 'ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಲ್ಪುಲೆ',
        appointments: 'ಎನ್ನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್‌ಲು',
        records: 'ಆರೋಗ್ಯ ದಾಖಲೆಲು',
        assistant: 'AI ಸಹಾಯಕೆ',
        settings: 'ಸೆಟ್ಟಿಂಗ್ಸ್',
        help: 'ಸಹಾಯ ಬುಕ್ಕ ಬೆಂಬಲ',
        logout: 'ಲಾಗ್ ಔಟ್',
      },
      common: {
        searchPlaceholder: 'ಡಾಕ್ಟರ್, ಸೇವೆಲೆನ್ ನಾಡ್ಲೆ...',
        dpdpTitle: 'ನಿಕ್ಲೆನ ಡೇಟಾ ಸುರಕ್ಷಿತವಾದುಂಡು',
        dpdpSubtitle: 'DPDP ಕಾಯ್ದೆ 2023 ತತ್ವದೊಟ್ಟಿಗೆ ರಚಿತ',
        notifications: 'ಅಧಿಸೂಚನೆಲು',
        noNotifications: 'ದಾಲ ಅಧಿಸೂಚನೆ ಇಜ್ಜಿ',
      },
    },
  },
  hi: {
    translation: {
      nav: {
        dashboard: 'डैशबोर्ड',
        doctors: 'डॉक्टर खोजें',
        services: 'चिकित्सा सेवाएं',
        book: 'अपॉइंटमेंट बुक करें',
        appointments: 'मेरे अपॉइंटमेंट',
        records: 'स्वास्थ्य रिकॉर्ड',
        assistant: 'AI सहायक',
        settings: 'सेटिंग्स',
        help: 'सहायता और समर्थन',
        logout: 'लॉग आउट',
      },
      common: {
        searchPlaceholder: 'डॉक्टर, सेवाएं खोजें...',
        dpdpTitle: 'आपका डेटा सुरक्षित है',
        dpdpSubtitle: 'DPDP अधिनियम 2023 सिद्धांतों के साथ डिज़ाइन किया गया',
        notifications: 'सूचनाएं',
        noNotifications: 'अभी कोई सूचना नहीं है',
      },
    },
  },
};

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

export default i18n;
