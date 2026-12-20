// import { useState } from 'react';
// import {
//   View,
//   Text,
//   TextInput,
//   TouchableOpacity,
//   ActivityIndicator,
//   Alert,
// } from 'react-native';
// import { SafeAreaView } from 'react-native-safe-area-context';
// import { useRouter } from 'expo-router';
// import AsyncStorage from '@react-native-async-storage/async-storage';
// import { RotateCcw, Smartphone, ShieldCheck, ArrowLeft } from 'lucide-react-native';
// import { requestOtp, verifyOtpAndLogin, type AppRole } from '../services/authService';

// const ROLES: { key: Exclude<AppRole, 'super_admin'>; label: string }[] = [
//   { key: 'customer', label: 'Customer' },
//   { key: 'rider', label: 'Rider' },
//   { key: 'owner', label: 'Plant Owner' },
// ];

// export default function LoginScreen() {
//   const router = useRouter();

//   const [phone, setPhone] = useState('');
//   const [fullName, setFullName] = useState('');
//   const [selectedRole, setSelectedRole] = useState<Exclude<AppRole, 'super_admin'>>('customer');
//   const [otp, setOtp] = useState('');
//   const [step, setStep] = useState<'phone' | 'otp'>('phone');
//   const [isExistingUser, setIsExistingUser] = useState(false);
//   const [devHint, setDevHint] = useState<string | undefined>();
//   const [loading, setLoading] = useState(false);

//   const handleReplayIntro = async () => {
//     await AsyncStorage.removeItem('paanipoint_has_seen_onboarding');
//     router.replace('/');
//   };

//   const handleSendOtp = async () => {
//     if (!phone.trim()) {
//       Alert.alert('Phone Required', 'Enter your Pakistani number (e.g. 03001234567).');
//       return;
//     }

//     try {
//       setLoading(true);
//       const res = await requestOtp(phone.trim());
//       setIsExistingUser(res.isExistingUser);
//       setDevHint(res.devHint);
//       setStep('otp');
//     } catch (err: any) {
//       Alert.alert('Could Not Send OTP', err?.message || 'Try again in a moment.');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleVerifyOtp = async () => {
//     if (otp.trim().length !== 4) {
//       Alert.alert('Invalid Code', 'Enter the 4-digit OTP code.');
//       return;
//     }

//     try {
//       setLoading(true);
//       const user = await verifyOtpAndLogin({
//         phone: phone.trim(),
//         code: otp.trim(),
//         role: selectedRole,
//         fullName: fullName.trim() || undefined,
//       });

//       if (user.status === 'blocked') {
//         Alert.alert(
//           'Account Suspended',
//           user.blocked_reason || 'Your account has been suspended. Contact PaaniPoint support.'
//         );
//         return;
//       }

//       // Route based on verified role from database
//       if (user.role === 'owner') {
//         router.replace('/owner' as any);
//       } else if (user.role === 'rider') {
//         router.replace('/rider' as any);
//       } else {
//         router.replace('/customer' as any);
//       }
//     } catch (err: any) {
//       Alert.alert('Login Failed', err?.message || 'Incorrect OTP code.');
//     } finally {
//       setLoading(false);
//     }
//   };

//   return (
//     <SafeAreaView className="flex-1 bg-surface justify-center px-6">
//       <View className="w-16 h-16 rounded-2xl bg-ice items-center justify-center self-center mb-4">
//         {step === 'phone' ? (
//           <Smartphone size={32} color="#0284C7" />
//         ) : (
//           <ShieldCheck size={32} color="#0284C7" />
//         )}
//       </View>

//       <Text className="font-jakarta text-2xl text-navy text-center">
//         {step === 'phone' ? 'Phone & Role Login' : 'Enter 4-Digit OTP'}
//       </Text>
//       <Text className="font-inter text-sm text-slate-500 text-center mt-1 mb-6">
//         {step === 'phone'
//           ? 'One-time verification via Pakistani mobile number'
//           : `Sent to ${phone}${devHint ? ` (${devHint})` : ''}`}
//       </Text>

//       {step === 'phone' ? (
//         <>
//           <Text className="font-inter-semibold text-xs text-slate-600 mb-2">
//             Select Role (for new signups)
//           </Text>
//           <View className="flex-row gap-2 mb-4">
//             {ROLES.map((r) => {
//               const active = selectedRole === r.key;
//               return (
//                 <TouchableOpacity
//                   key={r.key}
//                   onPress={() => setSelectedRole(r.key)}
//                   activeOpacity={0.8}
//                   className={`flex-1 py-2.5 rounded-xl border items-center ${
//                     active ? 'bg-primary border-primary' : 'bg-white border-slate-200'
//                   }`}
//                 >
//                   <Text
//                     className={`font-inter-semibold text-xs ${
//                       active ? 'text-white' : 'text-slate-700'
//                     }`}
//                   >
//                     {r.label}
//                   </Text>
//                 </TouchableOpacity>
//               );
//             })}
//           </View>

//           <TextInput
//             value={phone}
//             onChangeText={setPhone}
//             placeholder="03XX-XXXXXXX"
//             keyboardType="phone-pad"
//             className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 font-inter text-base text-navy mb-3"
//           />

//           <TextInput
//             value={fullName}
//             onChangeText={setFullName}
//             placeholder="Your Name (optional for returning users)"
//             className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 font-inter text-base text-navy mb-5"
//           />

//           <TouchableOpacity
//             onPress={handleSendOtp}
//             disabled={loading}
//             activeOpacity={0.85}
//             className="bg-primary py-4 rounded-xl items-center justify-center mb-4"
//           >
//             {loading ? (
//               <ActivityIndicator color="#FFFFFF" />
//             ) : (
//               <Text className="font-inter-semibold text-base text-white">Send OTP</Text>
//             )}
//           </TouchableOpacity>
//         </>
//       ) : (
//         <>
//           {!isExistingUser && (
//             <Text className="font-inter text-xs text-slate-500 text-center mb-2">
//               Creating account as <Text className="font-inter-semibold text-navy">{selectedRole}</Text>
//             </Text>
//           )}

//           <TextInput
//             value={otp}
//             onChangeText={setOtp}
//             placeholder="1234"
//             keyboardType="number-pad"
//             maxLength={4}
//             className="bg-white border border-slate-200 rounded-xl px-4 py-4 font-jakarta text-2xl text-navy text-center tracking-widest mb-4"
//           />

//           <TouchableOpacity
//             onPress={handleVerifyOtp}
//             disabled={loading}
//             activeOpacity={0.85}
//             className="bg-primary py-4 rounded-xl items-center justify-center mb-3"
//           >
//             {loading ? (
//               <ActivityIndicator color="#FFFFFF" />
//             ) : (
//               <Text className="font-inter-semibold text-base text-white">Verify & Continue</Text>
//             )}
//           </TouchableOpacity>

//           <TouchableOpacity
//             onPress={() => {
//               setStep('phone');
//               setOtp('');
//             }}
//             disabled={loading}
//             className="flex-row items-center justify-center py-2 mb-3"
//           >
//             <ArrowLeft size={15} color="#64748B" />
//             <Text className="font-inter text-xs text-slate-500 ml-1">Change Phone Number</Text>
//           </TouchableOpacity>
//         </>
//       )}

//       <TouchableOpacity
//         onPress={handleReplayIntro}
//         activeOpacity={0.8}
//         className="flex-row items-center justify-center bg-white border border-slate-200 px-5 py-3 rounded-xl mt-2"
//       >
//         <RotateCcw size={16} color="#0284C7" />
//         <Text className="font-inter-semibold text-sm text-primary ml-2">
//           Replay Splash & Guide
//         </Text>
//       </TouchableOpacity>
//     </SafeAreaView>
//   );
// }