import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Bell, X } from 'lucide-react-native';
import { OWNER_THEME } from './ownerTheme';

export interface OwnerNotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
}

interface OwnerNotificationsModalProps {
  visible: boolean;
  notifications: OwnerNotificationItem[];
  onClose: () => void;
  onClearAll: () => void;
}

export function OwnerNotificationsModal({
  visible,
  notifications,
  onClose,
  onClearAll,
}: OwnerNotificationsModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(15, 23, 42, 0.45)',
          justifyContent: 'center',
          paddingHorizontal: 18,
        }}
      >
        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 22,
            padding: 18,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
            maxHeight: '75%',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Bell size={18} color={OWNER_THEME.primary} />
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16,
                  color: OWNER_THEME.textHeading,
                  marginLeft: 8,
                }}
              >
                Notifications Popup
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: OWNER_THEME.rowBg,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={16} color={OWNER_THEME.textBody} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ gap: 10 }}>
              {notifications.length === 0 ? (
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 13,
                    color: OWNER_THEME.textMuted,
                    textAlign: 'center',
                    paddingVertical: 20,
                  }}
                >
                  No notifications right now.
                </Text>
              ) : (
                notifications.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      backgroundColor: OWNER_THEME.rowBg,
                      borderRadius: 14,
                      padding: 12,
                      borderWidth: 1,
                      borderColor: item.unread
                        ? OWNER_THEME.borderAccent
                        : OWNER_THEME.borderCard,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Inter_400Regular',
                        fontSize: 12,
                        color: OWNER_THEME.textMuted,
                        marginTop: 3,
                      }}
                    >
                      {item.detail}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Inter_500Medium',
                        fontSize: 10.5,
                        color: OWNER_THEME.primary,
                        marginTop: 4,
                      }}
                    >
                      {item.time}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <TouchableOpacity
              onPress={onClearAll}
              style={{
                flex: 1,
                height: 42,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderInput,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#FFFFFF',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 12.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                Clear All
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onClose}
              style={{
                flex: 1,
                height: 42,
                borderRadius: 12,
                backgroundColor: OWNER_THEME.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 12.5,
                  color: '#FFFFFF',
                }}
              >
                Done
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}