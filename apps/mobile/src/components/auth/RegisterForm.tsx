import { StyleSheet, View } from "react-native";
import { space } from "@/src/constants/tokens";
import { globalStyles } from "@/src/styles/global";
import { PASSWORD_HINT } from "@/src/utils/password";
import { InputWithIcon } from "../ui/Inputs/InputWithIcon";
import { SelectWithIcon } from "../ui/Inputs/SelectWithIcon";

export interface RegisterFormErrors {
  role?: string;
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export interface FormProps {
  setEmail: (text: string) => void;
  setUserRole: (text: string) => void;
  setPassword: (text: string) => void;
  setConfirmPassword: (text: string) => void;
  setName: (text: string) => void;
  userRole: string;
  errors?: RegisterFormErrors;
  /** @deprecated use errors */
  error?: string | false;
}

const userRoleData = [
  { label: 'Paciente', value: 'PATIENT' },
  { label: 'Cuidador', value: 'CAREGIVER' },
];

export function RegisterForm({ setEmail, setPassword, setUserRole, setConfirmPassword, setName, userRole, errors = {} }: FormProps) {
  return (
    <View style={[globalStyles.formContainer, styles.compact]}>
      <SelectWithIcon
        iconLeftName="user"
        data={userRoleData}
        value={userRole}
        label="Você é"
        placeholder="Paciente ou cuidador(a)"
        onChange={item => setUserRole(item.value)}
        error={errors.role}
      />

      <InputWithIcon
        iconLeftName="user"
        onChangeText={setName}
        label="Nome completo"
        placeholder="Como está no documento"
        autoCapitalize="words"
        error={errors.name}
      />

      <InputWithIcon
        iconLeftName="mail"
        onChangeText={setEmail}
        label="E-mail"
        placeholder='seuemail@exemplo.com'
        keyboardType="email-address"
        autoCapitalize="none"
        error={errors.email}
      />

      <InputWithIcon
        iconLeftName="lock"
        isPassword={true}
        onChangeText={setPassword}
        label="Senha"
        placeholder='Mínimo de 6 caracteres'
        hint={PASSWORD_HINT}
        error={errors.password}
      />

      <InputWithIcon
        iconLeftName="lock"
        isPassword={true}
        onChangeText={setConfirmPassword}
        label="Confirmar senha"
        placeholder='Repita a senha'
        error={errors.confirmPassword}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // 5 campos rotulados: espaçamento menor que o padrão para caber sem rolagem.
  compact: {
    gap: space.sm,
  },
});
