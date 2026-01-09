import Constants from 'expo-constants';
import { bridgeService } from './bridgeService';
import { getBridgeConfig } from '../lib/bridge-config';
import {
  BridgeComplianceCheck,
  BridgeComplianceResult,
  BridgeGetComplianceStatusResponse,
  BridgeGetRegionalComplianceResponse,
  BridgeInternationalTransfer,
  BridgeInternationalTransferRequest,
  BridgeRegion,
  BridgeRegionalCompliance
} from '../types/BridgeInternationalTypes';
import { BridgeApiResponse, BridgeCustomer } from '../types/BridgeTypes';

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()

// Compliance thresholds by region
const COMPLIANCE_THRESHOLDS = {
  us: {
    kycBasicLimit: 1000,    // USD daily
    kycFullLimit: 10000,    // USD daily
    reportingThreshold: 10000, // USD - Bank Secrecy Act
    sanctionsScreening: 'OFAC',
    amlMonitoring: true,
    pepScreening: true,
  },
  eu: {
    kycBasicLimit: 1000,    // EUR daily
    kycFullLimit: 10000,    // EUR daily
    reportingThreshold: 10000, // EUR - AML5 Directive
    sanctionsScreening: 'EU_SANCTIONS',
    amlMonitoring: true,
    pepScreening: true,
  },
  mx: {
    kycBasicLimit: 20000,   // MXN daily
    kycFullLimit: 200000,   // MXN daily
    reportingThreshold: 200000, // MXN - CNBV
    sanctionsScreening: 'OFAC',
    amlMonitoring: true,
    pepScreening: false,
  },
  ca: {
    kycBasicLimit: 1500,    // CAD daily
    kycFullLimit: 15000,    // CAD daily
    reportingThreshold: 15000, // CAD - FINTRAC
    sanctionsScreening: 'OSFI',
    amlMonitoring: true,
    pepScreening: true,
  },
  uk: {
    kycBasicLimit: 800,     // GBP daily
    kycFullLimit: 8000,     // GBP daily
    reportingThreshold: 8000, // GBP - FCA
    sanctionsScreening: 'UK_SANCTIONS',
    amlMonitoring: true,
    pepScreening: true,
  },
  br: {
    kycBasicLimit: 5000,    // BRL daily
    kycFullLimit: 50000,    // BRL daily
    reportingThreshold: 50000, // BRL - BACEN
    sanctionsScreening: 'OFAC',
    amlMonitoring: true,
    pepScreening: false,
  },
  in: {
    kycBasicLimit: 75000,   // INR daily
    kycFullLimit: 750000,   // INR daily
    reportingThreshold: 750000, // INR - RBI
    sanctionsScreening: 'OFAC',
    amlMonitoring: true,
    pepScreening: false,
  },
  global: {
    kycBasicLimit: 1000,    // USD daily
    kycFullLimit: 10000,    // USD daily
    reportingThreshold: 10000, // USD - FATF guidelines
    sanctionsScreening: 'COMPREHENSIVE',
    amlMonitoring: true,
    pepScreening: true,
  },
};

// Sanctioned countries list (updated regularly)
const SANCTIONED_COUNTRIES = [
  'IR', 'KP', 'SY', 'CU', 'RU', 'BY', // Major sanctioned countries
  'AF', 'MM', 'SO', 'SD', 'LY', 'YE', // Additional restricted countries
];

// High-risk countries requiring enhanced due diligence
const HIGH_RISK_COUNTRIES = [
  'PK', 'BD', 'NG', 'GH', 'KE', 'UG', 'TZ', 'ZM', 'ZW',
  'ID', 'MY', 'PH', 'TH', 'VN', 'LA', 'KH',
];

/**
 * Bridge API HTTP client for compliance endpoints
 */
const bridgeComplianceRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<BridgeApiResponse<T>> => {
  try {
    // Get Bridge configuration from secure backend
    const bridgeConfig = await getBridgeConfig();

    if (!bridgeConfig.apiKey) {
      return {
        error: {
          code: "BRIDGE_API_KEY_MISSING",
          message: "Bridge API key is not configured",
        },
      };
    }

    const url = `${bridgeConfig.apiUrl}${endpoint}`;
    const method = options.method || "GET";

    const headers: Record<string, string> = {
      "Api-Key": bridgeConfig.apiKey,
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string> || {}),
    };

    console.log(`🔒 Bridge Compliance API ${method}: ${endpoint}`);

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const responseData = await response.json();

    if (!response.ok) {
      console.error("❌ Bridge Compliance API Error:", responseData);
      return {
        error: {
          code: responseData.code || `HTTP_${response.status}`,
          message: responseData.message || `HTTP ${response.status}: ${response.statusText}`,
          details: responseData,
        },
      };
    }

    console.log("✅ Bridge Compliance API Success:", endpoint);
    return { data: responseData };
  } catch (error) {
    console.error("💥 Bridge Compliance API Network Error:", error);
    return {
      error: {
        code: "NETWORK_ERROR",
        message: `Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
      },
    };
  }
};

/**
 * Bridge Compliance Service for KYC/AML integration and sanctions screening
 */
export const bridgeComplianceService = {
  /**
   * Perform comprehensive compliance check for international transfer
   */
  performComplianceCheck: async (
    transferRequest: BridgeInternationalTransferRequest,
    customerId: string
  ): Promise<BridgeGetComplianceStatusResponse> => {
    try {
      console.log('🔒 Starting compliance check for transfer:', {
        customerId,
        amount: transferRequest.amount,
        sourceCurrency: transferRequest.sourceCurrency,
        destinationCurrency: transferRequest.destinationCurrency,
        paymentRail: transferRequest.paymentRail
      });

      // Get customer data from Bridge
      const customerResponse = await bridgeService.getCustomer(customerId);
      if (!customerResponse.success || !customerResponse.data) {
        return {
          success: false,
          error: 'Unable to retrieve customer data for compliance check',
        };
      }

      const customer = customerResponse.data;
      const checks: BridgeComplianceCheck[] = [];

      // 1. KYC Check
      const kycCheck = await bridgeComplianceService.performKycCheck(customer, transferRequest);
      checks.push(kycCheck);

      // 2. Sanctions Screening
      const sanctionsCheck = await bridgeComplianceService.performSanctionsScreening(customer, transferRequest);
      checks.push(sanctionsCheck);

      // 3. AML Check
      const amlCheck = await bridgeComplianceService.performAmlCheck(customer, transferRequest);
      checks.push(amlCheck);

      // 4. Regional-specific checks
      const region = bridgeComplianceService.getRegionFromPaymentRail(transferRequest.paymentRail);
      const regionalChecks = await bridgeComplianceService.performRegionalChecks(customer, transferRequest, region);
      checks.push(...regionalChecks);

      // Determine overall status
      const failedChecks = checks.filter(check => check.status === 'failed');
      const pendingChecks = checks.filter(check => check.status === 'pending');
      const reviewRequiredChecks = checks.filter(check => check.status === 'requires_review');

      let overallStatus: 'compliant' | 'non_compliant' | 'requires_review';
      let reviewRequired = false;
      let reviewReason: string | undefined;
      let blockedReasons: string[] = [];

      if (failedChecks.length > 0) {
        overallStatus = 'non_compliant';
        blockedReasons = failedChecks.map(check => check.details?.findings?.[0] || `${check.checkType} check failed`);
      } else if (reviewRequiredChecks.length > 0 || pendingChecks.length > 0) {
        overallStatus = 'requires_review';
        reviewRequired = true;
        reviewReason = reviewRequiredChecks.length > 0 
          ? 'Enhanced due diligence required'
          : 'Pending verification completion';
      } else {
        overallStatus = 'compliant';
      }

      const result: BridgeComplianceResult = {
        transferId: '', // Will be set when transfer is created
        overallStatus,
        checks,
        reviewRequired,
        reviewReason,
        blockedReasons: blockedReasons.length > 0 ? blockedReasons : undefined,
        approvedAt: overallStatus === 'compliant' ? new Date().toISOString() : undefined,
        nextReviewDate: reviewRequired ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() : undefined, // 30 days
      };

      console.log('✅ Compliance check completed:', {
        overallStatus,
        checksPerformed: checks.length,
        reviewRequired,
        blocked: blockedReasons.length > 0
      });

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      console.error('❌ Error performing compliance check:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Compliance check failed',
      };
    }
  },

  /**
   * Perform KYC verification check
   */
  performKycCheck: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest
  ): Promise<BridgeComplianceCheck> => {
    try {
      console.log('🔒 Performing KYC check for customer:', customer.id);

      const region = bridgeComplianceService.getRegionFromPaymentRail(transferRequest.paymentRail);
      const thresholds = COMPLIANCE_THRESHOLDS[region] || COMPLIANCE_THRESHOLDS.global;
      const transferAmount = parseFloat(transferRequest.amount);

      // Check customer verification status
      if (customer.verification_status !== 'active') {
        return {
          checkType: 'kyc',
          status: 'failed',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Bridge.xyz',
            reference: customer.id,
            findings: [`Customer verification status is ${customer.verification_status}, expected 'active'`],
          },
        };
      }

      // Check if amount requires enhanced KYC
      if (transferAmount > thresholds.kycFullLimit && customer.verification_status === 'active') {
        // For high amounts, we may need additional verification
        const requiresEnhanced = transferAmount > thresholds.kycFullLimit * 5; // 5x the limit
        
        if (requiresEnhanced) {
          return {
            checkType: 'kyc',
            status: 'requires_review',
            checkedAt: new Date().toISOString(),
            details: {
              provider: 'Bridge.xyz',
              reference: customer.id,
              riskScore: 75,
              findings: [`Large transfer amount (${transferAmount}) requires enhanced due diligence`],
            },
          };
        }
      }

      // Check requirements due
      if (customer.requirements_due && customer.requirements_due.length > 0) {
        return {
          checkType: 'kyc',
          status: 'requires_review',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Bridge.xyz',
            reference: customer.id,
            findings: customer.requirements_due,
          },
        };
      }

      return {
        checkType: 'kyc',
        status: 'passed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'Bridge.xyz',
          reference: customer.id,
          riskScore: 25,
        },
      };
    } catch (error) {
      console.error('❌ KYC check error:', error);
      return {
        checkType: 'kyc',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'Bridge.xyz',
          findings: ['KYC check could not be completed due to system error'],
        },
      };
    }
  },

  /**
   * Perform sanctions screening
   */
  performSanctionsScreening: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest
  ): Promise<BridgeComplianceCheck> => {
    try {
      console.log('🔒 Performing sanctions screening for customer:', customer.id);

      const customerCountry = customer.residential_address?.country;
      const destinationAccount = transferRequest.destination;

      // Check if customer is from sanctioned country
      if (customerCountry && SANCTIONED_COUNTRIES.includes(customerCountry.toUpperCase())) {
        return {
          checkType: 'sanctions',
          status: 'failed',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Internal Sanctions List',
            findings: [`Customer country ${customerCountry} is sanctioned`],
          },
        };
      }

      // Check destination country for international transfers
      if (destinationAccount.address?.country && 
          SANCTIONED_COUNTRIES.includes(destinationAccount.address.country.toUpperCase())) {
        return {
          checkType: 'sanctions',
          status: 'failed',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Internal Sanctions List',
            findings: [`Destination country ${destinationAccount.address.country} is sanctioned`],
          },
        };
      }

      // Check high-risk countries
      const isHighRisk = (customerCountry && HIGH_RISK_COUNTRIES.includes(customerCountry.toUpperCase())) ||
                        (destinationAccount.address?.country && 
                         HIGH_RISK_COUNTRIES.includes(destinationAccount.address.country.toUpperCase()));

      if (isHighRisk) {
        return {
          checkType: 'sanctions',
          status: 'requires_review',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Internal Risk Assessment',
            riskScore: 60,
            findings: ['Transaction involves high-risk jurisdiction requiring enhanced due diligence'],
          },
        };
      }

      // Check name against basic sanctions patterns (simplified screening)
      const customerName = `${customer.first_name} ${customer.last_name}`.toLowerCase();
      const suspiciousPatterns = [
        'vladimir putin', 'kim jong', 'ayatollah', 'assad', 'lukashenko',
        // This would be replaced with real sanctions list API in production
      ];

      const nameMatch = suspiciousPatterns.some(pattern => customerName.includes(pattern));
      if (nameMatch) {
        return {
          checkType: 'sanctions',
          status: 'requires_review',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Internal Name Screening',
            riskScore: 90,
            findings: ['Customer name requires manual review against sanctions lists'],
          },
        };
      }

      return {
        checkType: 'sanctions',
        status: 'passed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'Internal Sanctions Screening',
          riskScore: 10,
        },
      };
    } catch (error) {
      console.error('❌ Sanctions screening error:', error);
      return {
        checkType: 'sanctions',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'Internal Sanctions Screening',
          findings: ['Sanctions screening could not be completed due to system error'],
        },
      };
    }
  },

  /**
   * Perform AML (Anti-Money Laundering) check
   */
  performAmlCheck: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest
  ): Promise<BridgeComplianceCheck> => {
    try {
      console.log('🔒 Performing AML check for customer:', customer.id);

      const region = bridgeComplianceService.getRegionFromPaymentRail(transferRequest.paymentRail);
      const thresholds = COMPLIANCE_THRESHOLDS[region] || COMPLIANCE_THRESHOLDS.global;
      const transferAmount = parseFloat(transferRequest.amount);

      // Check if amount exceeds reporting threshold
      if (transferAmount >= thresholds.reportingThreshold) {
        return {
          checkType: 'aml',
          status: 'requires_review',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Internal AML System',
            riskScore: 80,
            findings: [
              `Transfer amount ${transferAmount} exceeds reporting threshold of ${thresholds.reportingThreshold}`,
              'Transaction requires regulatory reporting'
            ],
          },
        };
      }

      // Velocity checks (simplified - would use real transaction history)
      const isHighVelocity = transferAmount > thresholds.kycFullLimit * 2; // 2x daily limit in single transaction
      if (isHighVelocity) {
        return {
          checkType: 'aml',
          status: 'requires_review',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Internal AML System',
            riskScore: 70,
            findings: ['High-velocity transaction pattern detected'],
          },
        };
      }

      // Structured transaction detection (simplified)
      const isPotentiallyStructured = transferAmount > 9000 && transferAmount < 10000; // Just under reporting threshold
      if (isPotentiallyStructured && region === 'us') {
        return {
          checkType: 'aml',
          status: 'requires_review',
          checkedAt: new Date().toISOString(),
          details: {
            provider: 'Internal AML System',
            riskScore: 75,
            findings: ['Transaction amount suggests potential structuring behavior'],
          },
        };
      }

      return {
        checkType: 'aml',
        status: 'passed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'Internal AML System',
          riskScore: 20,
        },
      };
    } catch (error) {
      console.error('❌ AML check error:', error);
      return {
        checkType: 'aml',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'Internal AML System',
          findings: ['AML check could not be completed due to system error'],
        },
      };
    }
  },

  /**
   * Perform region-specific compliance checks
   */
  performRegionalChecks: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest,
    region: BridgeRegion
  ): Promise<BridgeComplianceCheck[]> => {
    const checks: BridgeComplianceCheck[] = [];

    try {
      console.log(`🔒 Performing regional compliance checks for region: ${region}`);

      switch (region) {
        case 'us':
          // OFAC check
          const ofacCheck = await bridgeComplianceService.performOFACCheck(customer, transferRequest);
          checks.push(ofacCheck);
          break;

        case 'eu':
          // European sanctions check
          const euSanctionsCheck = await bridgeComplianceService.performEuropeanSanctionsCheck(customer, transferRequest);
          checks.push(euSanctionsCheck);
          break;

        case 'mx':
          // CNBV compliance check
          const cnbvCheck = await bridgeComplianceService.performCNBVCheck(customer, transferRequest);
          checks.push(cnbvCheck);
          break;

        case 'global':
          // Comprehensive international checks
          const fatfCheck = await bridgeComplianceService.performFATFCheck(customer, transferRequest);
          checks.push(fatfCheck);
          break;
      }

      return checks;
    } catch (error) {
      console.error('❌ Regional compliance checks error:', error);
      return [{
        checkType: 'sanctions',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'Regional Compliance System',
          findings: ['Regional compliance checks could not be completed due to system error'],
        },
      }];
    }
  },

  /**
   * OFAC (Office of Foreign Assets Control) check for US transactions
   */
  performOFACCheck: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest
  ): Promise<BridgeComplianceCheck> => {
    try {
      // In production, this would integrate with OFAC's Specially Designated Nationals (SDN) list
      // For now, we perform basic checks
      
      const customerName = `${customer.first_name} ${customer.last_name}`.toLowerCase();
      
      // Basic OFAC patterns (would be replaced with real OFAC API)
      const ofacPatterns = [
        'specially designated national', 'sdn', 'blocked person',
        // Real implementation would use OFAC's comprehensive SDN list
      ];

      const hasMatch = ofacPatterns.some(pattern => customerName.includes(pattern));

      return {
        checkType: 'ofac',
        status: hasMatch ? 'requires_review' : 'passed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'OFAC Screening Service',
          reference: customer.id,
          riskScore: hasMatch ? 95 : 5,
          findings: hasMatch ? ['Potential match with OFAC list requires manual review'] : undefined,
        },
      };
    } catch (error) {
      return {
        checkType: 'ofac',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'OFAC Screening Service',
          findings: ['OFAC check could not be completed'],
        },
      };
    }
  },

  /**
   * European sanctions check
   */
  performEuropeanSanctionsCheck: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest
  ): Promise<BridgeComplianceCheck> => {
    try {
      // Check against EU sanctions list
      const customerCountry = customer.residential_address?.country;
      const euSanctionedCountries = ['RU', 'BY', 'IR', 'SY', 'KP'];

      const isSanctioned = customerCountry && euSanctionedCountries.includes(customerCountry.toUpperCase());

      return {
        checkType: 'european_sanctions',
        status: isSanctioned ? 'failed' : 'passed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'EU Sanctions Screening',
          reference: customer.id,
          riskScore: isSanctioned ? 95 : 5,
          findings: isSanctioned ? [`Customer country ${customerCountry} is subject to EU sanctions`] : undefined,
        },
      };
    } catch (error) {
      return {
        checkType: 'european_sanctions',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'EU Sanctions Screening',
          findings: ['European sanctions check could not be completed'],
        },
      };
    }
  },

  /**
   * CNBV (Comisión Nacional Bancaria y de Valores) check for Mexico
   */
  performCNBVCheck: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest
  ): Promise<BridgeComplianceCheck> => {
    try {
      const transferAmount = parseFloat(transferRequest.amount);
      const cnbvReportingThreshold = 200000; // MXN

      // CNBV requires reporting for transactions over 200,000 MXN
      const requiresReporting = transferRequest.sourceCurrency === 'mxn' && transferAmount >= cnbvReportingThreshold;

      return {
        checkType: 'aml',
        status: requiresReporting ? 'requires_review' : 'passed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'CNBV Compliance System',
          reference: customer.id,
          riskScore: requiresReporting ? 60 : 10,
          findings: requiresReporting ? [
            `Transaction amount ${transferAmount} MXN exceeds CNBV reporting threshold`,
            'Transaction requires CNBV regulatory reporting'
          ] : undefined,
        },
      };
    } catch (error) {
      return {
        checkType: 'aml',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'CNBV Compliance System',
          findings: ['CNBV compliance check could not be completed'],
        },
      };
    }
  },

  /**
   * FATF (Financial Action Task Force) check for global transactions
   */
  performFATFCheck: async (
    customer: BridgeCustomer,
    transferRequest: BridgeInternationalTransferRequest
  ): Promise<BridgeComplianceCheck> => {
    try {
      // FATF high-risk and non-cooperative jurisdictions
      const fatfHighRiskCountries = ['IR', 'KP', 'MM', 'PK']; // Updated list
      const fatfGreyListCountries = ['TR', 'JO', 'MV', 'BF', 'CM', 'KH']; // Countries with strategic deficiencies

      const customerCountry = customer.residential_address?.country;
      const destinationCountry = transferRequest.destination.address?.country;

      let riskLevel = 'low';
      let findings: string[] = [];

      if (customerCountry && fatfHighRiskCountries.includes(customerCountry.toUpperCase())) {
        riskLevel = 'high';
        findings.push(`Customer country ${customerCountry} is on FATF high-risk list`);
      } else if (customerCountry && fatfGreyListCountries.includes(customerCountry.toUpperCase())) {
        riskLevel = 'medium';
        findings.push(`Customer country ${customerCountry} is on FATF grey list`);
      }

      if (destinationCountry && fatfHighRiskCountries.includes(destinationCountry.toUpperCase())) {
        riskLevel = 'high';
        findings.push(`Destination country ${destinationCountry} is on FATF high-risk list`);
      } else if (destinationCountry && fatfGreyListCountries.includes(destinationCountry.toUpperCase())) {
        riskLevel = riskLevel === 'low' ? 'medium' : riskLevel;
        findings.push(`Destination country ${destinationCountry} is on FATF grey list`);
      }

      let status: 'passed' | 'requires_review' | 'failed';
      let riskScore: number;

      switch (riskLevel) {
        case 'high':
          status = 'failed';
          riskScore = 95;
          break;
        case 'medium':
          status = 'requires_review';
          riskScore = 70;
          break;
        default:
          status = 'passed';
          riskScore = 15;
      }

      return {
        checkType: 'aml',
        status,
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'FATF Compliance Screening',
          reference: customer.id,
          riskScore,
          findings: findings.length > 0 ? findings : undefined,
        },
      };
    } catch (error) {
      return {
        checkType: 'aml',
        status: 'failed',
        checkedAt: new Date().toISOString(),
        details: {
          provider: 'FATF Compliance Screening',
          findings: ['FATF compliance check could not be completed'],
        },
      };
    }
  },

  /**
   * Get regional compliance requirements
   */
  getRegionalCompliance: async (region: BridgeRegion): Promise<BridgeGetRegionalComplianceResponse> => {
    try {
      console.log(`🔒 Getting regional compliance requirements for: ${region}`);

      const complianceMap: Record<BridgeRegion, BridgeRegionalCompliance> = {
        us: {
          region: 'us',
          requirements: {
            kycLevel: 'full',
            documentsRequired: ['Government ID', 'Proof of Address', 'SSN or ITIN'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '10000',
              currency: 'usd',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES,
            restrictedAmounts: {
              minimum: '10',
              maximum: '100000',
              currency: 'usd',
            },
            businessHoursOnly: false,
            additionalDocuments: ['Bank Statement', 'Source of Funds Declaration'],
          },
        },
        eu: {
          region: 'eu',
          requirements: {
            kycLevel: 'full',
            documentsRequired: ['EU ID or Passport', 'Proof of Address'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '10000',
              currency: 'eur',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES,
            restrictedAmounts: {
              minimum: '10',
              maximum: '100000',
              currency: 'eur',
            },
            businessHoursOnly: false,
          },
        },
        mx: {
          region: 'mx',
          requirements: {
            kycLevel: 'intermediate',
            documentsRequired: ['Mexican ID', 'RFC', 'Proof of Address'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '200000',
              currency: 'mxn',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES,
            restrictedAmounts: {
              minimum: '100',
              maximum: '2000000',
              currency: 'mxn',
            },
            businessHoursOnly: true,
          },
        },
        global: {
          region: 'global',
          requirements: {
            kycLevel: 'full',
            documentsRequired: ['Government ID', 'Proof of Address'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '10000',
              currency: 'usd',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES.concat(HIGH_RISK_COUNTRIES),
            restrictedAmounts: {
              minimum: '100',
              maximum: '250000',
              currency: 'usd',
            },
            businessHoursOnly: true,
            additionalDocuments: ['Source of Funds', 'Enhanced Due Diligence'],
          },
        },
        ca: {
          region: 'ca',
          requirements: {
            kycLevel: 'full',
            documentsRequired: ['Canadian ID', 'Proof of Address'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '10000',
              currency: 'cad',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES,
            restrictedAmounts: {
              minimum: '10',
              maximum: '100000',
              currency: 'cad',
            },
            businessHoursOnly: false,
          },
        },
        uk: {
          region: 'uk',
          requirements: {
            kycLevel: 'full',
            documentsRequired: ['UK ID or Passport', 'Proof of Address'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '10000',
              currency: 'gbp',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES,
            restrictedAmounts: {
              minimum: '10',
              maximum: '100000',
              currency: 'gbp',
            },
            businessHoursOnly: false,
          },
        },
        br: {
          region: 'br',
          requirements: {
            kycLevel: 'full',
            documentsRequired: ['Brazilian CPF/CNPJ', 'Proof of Address'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '50000',
              currency: 'brl',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES,
            restrictedAmounts: {
              minimum: '50',
              maximum: '500000',
              currency: 'brl',
            },
            businessHoursOnly: true,
          },
        },
        in: {
          region: 'in',
          requirements: {
            kycLevel: 'full',
            documentsRequired: ['Aadhaar Card', 'PAN Card', 'Proof of Address'],
            sanctionsScreening: true,
            amlMonitoring: true,
            transactionReporting: true,
            reportingThreshold: {
              amount: '700000',
              currency: 'inr',
            },
          },
          restrictions: {
            blockedCountries: SANCTIONED_COUNTRIES,
            restrictedAmounts: {
              minimum: '100',
              maximum: '7000000',
              currency: 'inr',
            },
            businessHoursOnly: true,
            additionalDocuments: ['Form 60/61', 'Income Declaration'],
          },
        },
      };

      const compliance = complianceMap[region];
      if (!compliance) {
        return {
          success: false,
          error: `Regional compliance requirements not found for region: ${region}`,
        };
      }

      console.log('✅ Regional compliance requirements retrieved');
      return {
        success: true,
        data: compliance,
      };
    } catch (error) {
      console.error('❌ Error getting regional compliance:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get regional compliance',
      };
    }
  },

  /**
   * Get compliance status for existing transfer
   */
  getComplianceStatus: async (transferId: string): Promise<BridgeGetComplianceStatusResponse> => {
    try {
      console.log(`🔒 Getting compliance status for transfer: ${transferId}`);

      // In production, this would retrieve the actual compliance status from database/Bridge
      // For now, return mock data
      const mockComplianceResult: BridgeComplianceResult = {
        transferId,
        overallStatus: 'compliant',
        checks: [
          {
            checkType: 'kyc',
            status: 'passed',
            checkedAt: new Date().toISOString(),
            details: {
              provider: 'Bridge.xyz',
              riskScore: 25,
            },
          },
          {
            checkType: 'sanctions',
            status: 'passed',
            checkedAt: new Date().toISOString(),
            details: {
              provider: 'Internal Sanctions Screening',
              riskScore: 10,
            },
          },
          {
            checkType: 'aml',
            status: 'passed',
            checkedAt: new Date().toISOString(),
            details: {
              provider: 'Internal AML System',
              riskScore: 20,
            },
          },
        ],
        reviewRequired: false,
        approvedAt: new Date().toISOString(),
      };

      return {
        success: true,
        data: mockComplianceResult,
      };
    } catch (error) {
      console.error('❌ Error getting compliance status:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get compliance status',
      };
    }
  },

  /**
   * Update compliance status for transfer
   */
  updateComplianceStatus: async (
    transferId: string,
    complianceResult: BridgeComplianceResult
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      console.log(`🔒 Updating compliance status for transfer: ${transferId}`);

      // In production, this would update the compliance status in database
      // For now, just log the update
      console.log('Compliance status updated:', {
        transferId,
        overallStatus: complianceResult.overallStatus,
        checksCompleted: complianceResult.checks.length,
        reviewRequired: complianceResult.reviewRequired,
      });

      return {
        success: true,
      };
    } catch (error) {
      console.error('❌ Error updating compliance status:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update compliance status',
      };
    }
  },

  /**
   * Get region from payment rail
   */
  getRegionFromPaymentRail: (paymentRail: string): BridgeRegion => {
    const railToRegionMap: Record<string, BridgeRegion> = {
      'ach': 'us',
      'sepa': 'eu',
      'spei': 'mx',
      'swift': 'global',
      'wire': 'global',
      'pix': 'br',
      'faster_payments': 'uk',
      'interac': 'ca',
      'upi': 'in',
      'domestic_wire': 'us',
      'international_wire': 'global',
    };
    
    return railToRegionMap[paymentRail] || 'global';
  },

  /**
   * Check if service is configured
   */
  isConfigured: async (): Promise<boolean> => {
    try {
      const bridgeConfig = await getBridgeConfig();
      return !!bridgeConfig.apiKey && !!bridgeConfig.apiUrl;
    } catch {
      return false;
    }
  },

  /**
   * Test compliance service connectivity
   */
  testConnection: async (): Promise<{ success: boolean; error?: string }> => {
    const isConfigured = await bridgeComplianceService.isConfigured();
    if (!isConfigured) {
      return {
        success: false,
        error: "Bridge Compliance API not configured",
      };
    }

    try {
      // Test basic connectivity
      const response = await bridgeComplianceRequest<any>('/customers?limit=1');
      return {
        success: !response.error,
        error: response.error?.message,
      };
    } catch (error) {
      return {
        success: false,
        error: `Compliance service test failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  },
};