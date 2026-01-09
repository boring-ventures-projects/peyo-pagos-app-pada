import { useThemeColor } from "@/app/hooks/useThemeColor";
import { Ionicons } from "@expo/vector-icons";
import { FormikProps } from "formik";
import React, { forwardRef, useState } from "react";
import {
  KeyboardTypeOptions,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  TouchableOpacity,
  View
} from "react-native";

export interface FormFieldProps extends TextInputProps {
  label: string;
  formikKey: string;
  formikProps: FormikProps<any>;
  leftIcon?: React.ReactNode;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  importantForAutofill?: "auto" | "no" | "noExcludeDescendants" | "yes" | "yesExcludeDescendants";
  clearButtonMode?: TextInputProps['clearButtonMode'];
  passwordRules?: string;
  dataDetectorTypes?: TextInputProps['dataDetectorTypes'];
  helpText?: string;
  transformText?: (text: string) => string;
  stylesLabel?: StyleProp<TextStyle>;
}

export const FormField = forwardRef<TextInput, FormFieldProps>(({
  label,
  formikKey,
  formikProps,
  leftIcon,
  secureTextEntry = false,
  keyboardType = "default",
  autoCapitalize = "none",
  autoComplete,
  textContentType,
  importantForAutofill,
  clearButtonMode = "while-editing",
  passwordRules,
  dataDetectorTypes,
  helpText,
  transformText,
  stylesLabel,
  ...props
}, ref) => {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const textColor = useThemeColor({}, "text");
  const placeholderColor = useThemeColor({}, "textSecondary"); const backgroundColor = useThemeColor({}, "background");
  const borderColor = useThemeColor({}, "border");
  const errorColor = useThemeColor({}, "error");
  const primaryColor = useThemeColor({}, "tint");

  const togglePasswordVisibility = () => {
    setIsPasswordVisible(!isPasswordVisible);
  };

  const handleFocus = (e: any) => {
    setIsFocused(true);
    if (props.onFocus) {
      props.onFocus(e);
    }
  };

  const handleBlur = (e: any) => {
    console.log(`🔍 Field "${formikKey}" blur event`);
    setIsFocused(false);

    // Temporarily remove ALL Formik interactions on blur to isolate the issue
    // Only handle visual state changes

    // Call the original onBlur if provided (but not Formik's)
    if (props.onBlur && props.onBlur !== formikProps.handleBlur) {
      props.onBlur(e);
    }
  };

  const handleChangeText = (text: string) => {
    const transformedText = transformText ? transformText(text) : text;
    formikProps.handleChange(formikKey)(transformedText);
  };

  const error = formikProps.touched[formikKey] && formikProps.errors[formikKey];
  const hasValue =
    formikProps.values[formikKey] && formikProps.values[formikKey].length > 0;

  const getBorderColor = () => {
    if (error) return errorColor;
    if (isFocused) return primaryColor;
    if (hasValue) return primaryColor;
    return borderColor;
  };

  const getBorderWidth = () => {
    if (error || isFocused || hasValue) return 1.5;
    return 1;
  };

  return (
    <View style={styles.container}>
      {label && (
        <Text style={[styles.label, { color: textColor }, stylesLabel]}>{label}</Text>
      )}

      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor,
            borderColor: getBorderColor(),
            borderWidth: getBorderWidth(),
          },
        ]}
      >
        {leftIcon && <View style={styles.iconContainer}>{leftIcon}</View>}

        <TextInput
          ref={ref as React.RefObject<TextInput>}
          style={[
            styles.input,
            {
              color: textColor,
              marginLeft: leftIcon ? 0 : 16,
            },
          ]}
          placeholder={props.placeholder}
          placeholderTextColor={placeholderColor}
          value={formikProps.values[formikKey]}
          onChangeText={handleChangeText}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onSubmitEditing={(e) => {
            console.log(`🔥 onSubmitEditing called for ${formikKey}`);
            // Prevent any form submission on return key press - DO NOTHING
            return false;
          }}
          returnKeyType="next"
          blurOnSubmit={false}
          enablesReturnKeyAutomatically={false}
          secureTextEntry={secureTextEntry && !isPasswordVisible}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          textContentType={textContentType}
          autoCorrect={false}
          spellCheck={false}
          clearButtonMode={clearButtonMode}
          importantForAutofill={importantForAutofill}
          passwordRules={passwordRules}
          dataDetectorTypes={dataDetectorTypes}
          {...props}
        />

        {secureTextEntry && (
          <TouchableOpacity
            style={styles.visibilityToggle}
            onPress={togglePasswordVisibility}
          >
            <Ionicons
              name={isPasswordVisible ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={hasValue || isFocused ? primaryColor : placeholderColor}
            />
          </TouchableOpacity>
        )}
      </View>

      {error && (
        <Text style={[styles.errorText, { color: errorColor }]}>
          {formikProps.errors[formikKey]?.toString()}
        </Text>
      )}
      {helpText && !error && (
        <Text style={[styles.helpText, { color: placeholderColor }]}>
          {helpText}
        </Text>
      )}
    </View>
  );
});

FormField.displayName = 'FormField';

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
    width: "100%",
  },
  label: {
    marginBottom: 8,
    fontSize: 14,
    fontWeight: "500",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    height: 56,
    borderWidth: 1,
  },
  iconContainer: {
    paddingHorizontal: 16,
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  input: {
    flex: 1,
    height: "100%",
    padding: 0,
    fontSize: 16,
    paddingRight: 16,
  },
  visibilityToggle: {
    paddingHorizontal: 16,
    height: "100%",
    justifyContent: "center",
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "400",
  },
  helpText: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "400",
  },
});

export default FormField;
