import React from 'react';
import { View } from 'react-native';

export interface IconProps {
  readonly size?: number;

  readonly color: string;
}

export function PlusIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  const offset = (size - stroke) / 2;
  const bar = { backgroundColor: color, borderRadius: stroke / 2 };
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: offset,
          left: 0,
          width: size,
          height: stroke,
          ...bar,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: offset,
          width: stroke,
          height: size,
          ...bar,
        }}
      />
    </View>
  );
}

export function MinusIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: (size - stroke) / 2,
          left: 0,
          width: size,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
    </View>
  );
}

/** Cross (✕): two diagonal bars. */
export function CloseIcon({ size = 14, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 6));
  const length = Math.sqrt(2) * (size - stroke) + stroke;
  const diagonal = {
    position: 'absolute' as const,
    top: (size - length) / 2,
    left: (size - length) / 2,
    width: length,
    height: stroke,
    backgroundColor: color,
    borderRadius: stroke / 2,
  };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[diagonal, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[diagonal, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

export function ChevronLeftIcon({ size = 26, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2.5, size / 9);
  const box = size * 0.62;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: box,
          height: box,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderTopLeftRadius: stroke * 1.6,
          transform: [{ rotate: '45deg' }],
          marginLeft: stroke * 0.8,
        }}
      />
    </View>
  );
}

export function CheckIcon({ size = 16, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 8));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.42,
          height: size * 0.78,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomRightRadius: stroke * 0.8,
          transform: [{ rotate: '45deg' }],
          marginTop: -size * 0.12,
        }}
      />
    </View>
  );
}

export function ChevronRightIcon({ size = 18, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, size / 9);
  const box = size * 0.58;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: box,
          height: box,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          borderTopRightRadius: stroke * 1.6,
          transform: [{ rotate: '45deg' }],
          marginRight: stroke * 0.8,
        }}
      />
    </View>
  );
}

export function CalendarIcon({ size = 20, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.16,
          left: size * 0.06,
          width: size * 0.88,
          height: size * 0.78,
          borderRadius: size * 0.16,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: size * 0.27,
          width: stroke,
          height: size * 0.3,
          borderRadius: stroke / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: size * 0.73 - stroke,
          width: stroke,
          height: size * 0.3,
          borderRadius: stroke / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.42,
          left: size * 0.06 + stroke,
          width: size * 0.88 - stroke * 2,
          height: stroke,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function HeartIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const side = size * 0.55;
  return (
    <View style={{ width: size, height: size }}>
      {[0, 1].map((index) => (
        <View
          key={index}
          style={{
            position: 'absolute',
            top: size * 0.1,
            left: index * (size - side),
            width: side,
            height: side,
            borderRadius: side / 2,
            backgroundColor: color,
          }}
        />
      ))}
      <View
        style={{
          position: 'absolute',
          top: size * 0.26,
          left: (size - side) / 2,
          width: side,
          height: side,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function SlidersIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  const knob = Math.round(size * 0.32);
  const rows = [
    { y: size * (1 / 6), knobX: size * 0.2 },
    { y: size * (3 / 6), knobX: size * 0.58 },
    { y: size * (5 / 6), knobX: size * 0.34 },
  ];
  return (
    <View style={{ width: size, height: size }}>
      {rows.map((row, index) => (
        <React.Fragment key={index}>
          <View
            style={{
              position: 'absolute',
              top: row.y - stroke / 2,
              left: 0,
              width: size,
              height: stroke,
              backgroundColor: color,
              borderRadius: stroke / 2,
            }}
          />
          <View
            style={{
              position: 'absolute',
              top: row.y - knob / 2,
              left: Math.min(row.knobX, size - knob),
              width: knob,
              height: knob,
              borderRadius: knob / 2,
              backgroundColor: color,
            }}
          />
        </React.Fragment>
      ))}
    </View>
  );
}

export function HangerIcon({ size = 48, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 18));
  const hookD = stroke * 3;
  const hookGap = stroke * 2;

  const theta = 28 * (Math.PI / 180);
  const leg = size * 0.52;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const apexY = hookD + hookGap;
  const centerY = apexY + (leg / 2) * cosT;
  const baseHalfWidth = (leg / 2) * sinT;
  const bar = { backgroundColor: color, borderRadius: stroke / 2 };
  return (
    <View style={{ width: size, height: size }}>
      {/* Hook */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: (size - hookD) / 2,
          width: hookD,
          height: hookD,
          borderRadius: hookD / 2,
          borderWidth: stroke,
          borderColor: color,
          backgroundColor: 'transparent',
        }}
      />

      <View style={{ width: leg, height: stroke, position: 'absolute' }}>
        <View
          style={{
            position: 'absolute',
            top: centerY - leg / 2,
            left: size / 2 - (leg / 2) * sinT - leg / 2,
            width: leg,
            height: stroke,
            ...bar,
            transform: [{ rotate: '-28deg' }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: centerY - leg / 2,
            left: size / 2 + (leg / 2) * sinT - leg / 2,
            width: leg,
            height: stroke,
            ...bar,
            transform: [{ rotate: '28deg' }],
          }}
        />
      </View>
      {/* Base bar */}
      <View
        style={{
          position: 'absolute',
          top: apexY + leg * cosT,
          left: size / 2 - baseHalfWidth,
          width: baseHalfWidth * 2,
          height: stroke,
          ...bar,
        }}
      />
    </View>
  );
}

export function SparklesIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const big = size * 0.52;
  const small = size * 0.26;
  const square = (side: number) => ({
    width: side,
    height: side,
    backgroundColor: color,
    borderRadius: side / 6,
  });
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: (size - big) / 2,
          left: (size - big) / 2,
          transform: [{ rotate: '45deg' }],
          ...square(big),
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.04,
          right: size * 0.02,
          transform: [{ rotate: '45deg' }],
          ...square(small),
        }}
      />
    </View>
  );
}

export function CloudIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const bar = { backgroundColor: color };
  return (
    <View style={{ width: size, height: size }}>
      {/* Horizontal capsule */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.16,
          left: size * 0.06,
          width: size * 0.88,
          height: size * 0.42,
          borderRadius: size * 0.21,
          ...bar,
        }}
      />
      {/* Left disc */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.36,
          left: size * 0.14,
          width: size * 0.44,
          height: size * 0.44,
          borderRadius: size * 0.22,
          ...bar,
        }}
      />
    </View>
  );
}
