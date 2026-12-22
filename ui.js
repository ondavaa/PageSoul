import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X } from 'lucide-react-native';
export const C = {
  bg: '#0C0D0F',
  card: '#15171A',
  chip: '#202226',
  ln: '#2A2D31',
  ink: '#F4F5F1',
  mut: '#A5A9B0',
  ac: '#C6FF3D',
  am: '#C6FF3D',
};
export const s = StyleSheet.create({
  screen: { flex: 1, padding: 20, backgroundColor: C.bg },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.ln,
    padding: 20,
    backgroundColor: C.card,
    gap: 12,
  },
  h2: { fontFamily: 'Bold', fontSize: 26, color: C.ink, letterSpacing: -0.8, marginBottom: 8 },
  ink: { fontFamily: 'Body', color: C.ink, fontSize: 15, lineHeight: 23 },
  mut: { fontFamily: 'Body', color: C.mut, fontSize: 13, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  input: {
    color: C.ink,
    backgroundColor: C.bg,
    padding: 13,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: C.ln,
    fontFamily: 'Body',
    fontSize: 15,
    minHeight: 48,
  },
  wrap: { gap: 16, paddingBottom: 32 },
});
export function T({ children, size = 15, color = C.ink, bold, mono, style, ...rest }) {
  return (
    <Text
      {...rest}
      style={[
        {
          color,
          fontSize: size,
          lineHeight: Math.ceil(size * 1.43),
          fontFamily: mono ? 'Mono' : bold ? 'Bold' : 'Body',
          letterSpacing: bold ? -size * 0.022 : 0,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export const Sub = (props) => <T color={C.mut} size={13} {...props} />;
export const Row = ({ style, ...props }) => <View style={[s.row, style]} {...props} />;
export const Card = ({ style, ...props }) => <View style={[s.card, style]} {...props} />;
export const Btn = ({
  t,
  onPress,
  style,
  icon: Icon,
  quiet = false,
  small = false,
  disabled = false,
  label,
}) => {
  const color = quiet ? C.ink : C.bg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || t}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed, hovered }) => [
        {
          minHeight: small ? 35 : 46,
          paddingHorizontal: small ? 12 : 18,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          backgroundColor: quiet ? C.chip : C.ac,
          opacity: disabled || !onPress ? 0.5 : pressed ? 0.65 : hovered ? 0.85 : 1,
        },
        style,
      ]}
    >
      {Icon && <Icon color={color} size={small ? 16 : 19} />}
      {t && (
        <T bold size={small ? 13 : 15} color={color}>
          {t}
        </T>
      )}
    </Pressable>
  );
};
export function Field({ label, style, ...props }) {
  return (
    <View style={{ gap: 6 }}>
      {label && <Sub>{label}</Sub>}
      <TextInput
        accessibilityLabel={label || props.placeholder}
        placeholderTextColor="#83878E"
        style={[s.input, style]}
        {...props}
      />
    </View>
  );
}
export function Chips({ items, value, onChange, values }) {
  return (
    <Row style={{ gap: 7 }}>
      {items.map((name, i) => {
        const active = values ? values.includes(i) : value === i;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(i)}
            style={{
              paddingHorizontal: 13,
              paddingVertical: 9,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: active ? C.ac : C.ln,
              backgroundColor: active ? '#242D16' : C.card,
            }}
          >
            <T size={13} color={active ? C.ac : C.mut}>
              {name}
            </T>
          </Pressable>
        );
      })}
    </Row>
  );
}
export const Multi = ({ onToggle, ...props }) => <Chips {...props} onChange={onToggle} />;
export function Sheet({ title, close, children }) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          backgroundColor: '#000b',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 12,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 590,
            maxHeight: '92%',
            borderRadius: 20,
            backgroundColor: C.card,
            borderColor: C.ln,
            borderWidth: 1,
          }}
        >
          <Row style={{ padding: 18 }}>
            <T size={22} bold style={{ flex: 1 }}>
              {title}
            </T>
            <Btn quiet small icon={X} label="Закрыть" onPress={close} />
          </Row>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 14 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
