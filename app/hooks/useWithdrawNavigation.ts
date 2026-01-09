import { useRouter } from "expo-router";

/**
 * Custom hook for handling withdrawal flow navigation
 * Ensures consistent navigation behavior throughout the withdrawal flow
 */
export const useWithdrawNavigation = () => {
  const router = useRouter();

  const navigateToHome = () => {
    router.replace("/(private)/home");
  };

  const navigateToWithdrawalMethod = () => {
    router.push("/(private)/withdraw/withdrawal-method");
  };

  const navigateToAddBankAccount = (
    method: string,
    methodName: string,
    destination: string,
    destinationName: string,
    accountOwnerType?: string,
    prefilledData?: Record<string, any>
  ) => {
    router.push({
      pathname: "/(private)/withdraw/add-bank-account",
      params: {
        method,
        methodName,
        destination,
        destinationName,
        accountOwnerType: accountOwnerType || 'my-account',
        ...(prefilledData && { prefilledData: JSON.stringify(prefilledData) }),
      }
    });
  };

  const navigateToWithdrawalAmount = (
    method: string,
    methodName: string,
    destination: string,
    destinationName: string,
    accountId?: string,
    accountName?: string,
    bankName?: string,
    last4?: string
  ) => {
    router.push({
      pathname: "/(private)/withdraw/withdrawal-amount",
      params: {
        method,
        methodName,
        destination,
        destinationName,
        accountId,
        accountName,
        bankName,
        last4,
      }
    });
  };

  const navigateToWithdrawalConfirmation = (
    method: string,
    methodName: string,
    destination: string,
    destinationName: string,
    accountId: string,
    amount: string,
    walletId?: string
  ) => {
    router.push({
      pathname: "/(private)/withdraw/withdrawal-confirmation",
      params: {
        method,
        methodName,
        destination,
        destinationName,
        accountId,
        amount,
        walletId,
      }
    });
  };

  return {
    navigateToHome,
    navigateToWithdrawalMethod,
    navigateToAddBankAccount,
    navigateToWithdrawalAmount,
    navigateToWithdrawalConfirmation,
  };
}; 