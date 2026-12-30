import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, BottomSheet } from '../components';
import { useTheme } from '../theme/useTheme';
import { wornToday } from '../../domain/wardrobe';
import type { Garment, Outfit } from '../../domain/types';
import { useI18n } from '../i18n/useI18n';

interface Props {
  items: readonly Garment[];
  outfit?: Outfit | undefined;
  label: string;
  disabled: boolean;
  onWear: () => Promise<void>;
  testID: string;
}

export function WearButton({ items, outfit, label, disabled, onWear, testID }: Props) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const now = Date.now();
  const repeated = outfit
    ? wornToday(outfit, now)
    : items.length > 0 && items.every((item) => wornToday(item, now));
  const save = async () => {
    setConfirming(false);
    if (pending || disabled) return;
    setPending(true);
    try {
      await onWear();
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <Button
        variant="secondary"
        label={repeated ? t('wear.anotherToday') : label}
        disabled={disabled || pending}
        testID={testID}
        onPress={() => {
          const time = Date.now();
          if ((outfit && wornToday(outfit, time)) || items.some((item) => wornToday(item, time)))
            setConfirming(true);
          else void save();
        }}
      />
      {confirming && (
        <BottomSheet
          visible
          onClose={() => setConfirming(false)}
          title={repeated ? t('wear.anotherTitle') : t('wear.alreadyTitle')}>
          <View style={{ paddingHorizontal: theme.spacing[4], gap: 12 }}>
            <Text style={{ color: theme.colors.onBg }}>
              {outfit && repeated ? t('wear.alreadyWore', { name: outfit.name }) : null}
              {items.length === 1 && !outfit ? t('wear.singleHint') : t('wear.multiHint')}
            </Text>
            <Button
              label={repeated ? t('wear.another') : t('wear.log')}
              onPress={() => {
                void save();
              }}
              disabled={disabled || pending}
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setConfirming(false)}
            />
          </View>
        </BottomSheet>
      )}
    </>
  );
}
