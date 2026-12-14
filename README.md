
![HOMI App Overview](assets/HOMI-App-Overview.png)

![HOMI App Features](assets/HOMI-App-Features.png)


# HOMI – Home Passport

**HOMI** is a React Native mobile application designed to help users organise household belongings, purchase information, receipts and product warranties in one place.

Developed for **Smartphone Apps – Assessment 2**.

## Features

- Add, view, edit and delete household items.
- Record product names, brands, models and purchase dates.
- Track warranty expiry dates with colour-coded indicators.
- Attach product photographs and PDF receipts.
- Search and manage registered items.
- View and share PDF documents.
- Register, verify email addresses, sign in and sign out using Supabase Auth.
- Store household item records locally using AsyncStorage.
- Access informative modals and deletion confirmations.
- Navigate between Home, Items, Add Item and Account screens.

## Technologies

- JavaScript
- React Native
- Expo SDK 58
- React Hooks
- AsyncStorage
- Supabase Auth
- Git and GitHub

## Getting Started

### Requirements

- Node.js and npm
- Expo Go on a compatible mobile device
- A configured Supabase project for authentication

### Installation

Clone the repository:

```bash
git clone https://github.com/Ozgurserin1/HOMI-Home-Passport.git
cd HOMI-Home-Passport
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file in the project directory and configure the Supabase environment variables:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_KEY=your_supabase_publishable_or_anon_key
```

Use only a client-safe Supabase key. Never place a service-role or secret key in the mobile application.

Start the development server:

```bash
npx expo start
```

Scan the QR code using Expo Go on a compatible device.

## Testing

HOMI was tested on a physical iPhone using Expo Go.

Testing covered:

- Adding, editing and deleting household items
- Searching for registered products
- Warranty status display
- Photograph and PDF handling
- Account registration and email verification
- Sign-in and sign-out
- Local data persistence after restarting the application
- Informative and confirmation modals

## Version

**v1.0.0 – Initial Release**

[Download HOMI v1.0.0 source code](https://github.com/Ozgurserin1/HOMI-Home-Passport/releases/tag/v1.0.0)

## Project Information

**Application:** HOMI – Home Passport

**Platform:** React Native / Expo

**Assessment:** Smartphone Apps – Assessment 2

**Repository:** https://github.com/Ozgurserin1/HOMI-Home-Passport

## License

This project is distributed under the MIT License. See the `LICENSE` file for details.
