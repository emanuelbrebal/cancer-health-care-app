import { Colors } from "@/src/constants/Colors";
import { InputStyles } from "@/src/styles/Inputs";
import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import { StyleProp, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View, ViewStyle } from "react-native";
import { color, space, typography } from "@/src/constants/tokens";

const labelStyles = StyleSheet.create({
  label: { ...typography.smallStrong, color: color.text.primary, marginBottom: space.xs },
  hint: { ...typography.caption, color: color.text.secondary, marginTop: space.xxs },
});

interface InputWithIconProps extends Omit<TextInputProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  iconLeftName?: keyof typeof Feather.glyphMap;
  iconRightName?: keyof typeof Feather.glyphMap;
  iconColor?: string;
  isPassword?: boolean;
  error?: string;
  label?: string;
  /** Orientação sob o campo; o erro ocupa o lugar dela. */
  hint?: string;
}

export function InputWithIcon({ iconLeftName, iconRightName, iconColor = Colors.lilacPrimary, isPassword = false, error, label, hint, style, ...rest }: InputWithIconProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <View style={style}>
      {label ? <Text style={labelStyles.label}>{label}</Text> : null}
      <View style={[InputStyles.inputContainer, error ? InputStyles.inputContainerError : null]}>
        {iconLeftName && <Feather name={iconLeftName} size={20} color={error ? Colors.status.error : iconColor} style={InputStyles.iconLeft} />}

        <TextInput
          style={InputStyles.inputField}
          placeholderTextColor={Colors.purpleSecondary}
          secureTextEntry={isPassword && !isPasswordVisible}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={hint}
          {...rest}
        />

        {iconRightName && <Feather name={iconRightName} size={20} color={iconColor} style={InputStyles.iconLeft} />}
        {isPassword && (
          <TouchableOpacity
            onPress={() => setIsPasswordVisible(!isPasswordVisible)}
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? 'Ocultar senha' : 'Mostrar senha'}
            hitSlop={space.sm}
          >
            <Feather
              name={isPasswordVisible ? "eye" : "eye-off"}
              size={20}
              color={Colors.lilacPrimary}
            />
          </TouchableOpacity>
        )}
      </View>
      {error ? <Text style={InputStyles.errorText}>{error}</Text> : null}
      {hint && !error ? <Text style={labelStyles.hint}>{hint}</Text> : null}
    </View>
  );
}
