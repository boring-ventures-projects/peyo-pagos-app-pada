import { Ionicons } from '@expo/vector-icons';
import React, { useState, useMemo } from 'react';
import {
    FlatList,
    Modal,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { ThemedText } from '../../components/ThemedText';
import { useThemeColor } from '../../hooks/useThemeColor';
import { Strings } from '../../constants/Strings';

export interface Country {
  name: string;
  code: string;
  flag: string;
  dial_code: string;
}

export const countries: Country[] = [
  { name: 'Afghanistan', code: 'AF', flag: '🇦🇫', dial_code: '+93' },
  { name: 'Albania', code: 'AL', flag: '🇦🇱', dial_code: '+355' },
  { name: 'Algeria', code: 'DZ', flag: '🇩🇿', dial_code: '+213' },
  { name: 'American Samoa', code: 'AS', flag: '🇦🇸', dial_code: '+1684' },
  { name: 'Andorra', code: 'AD', flag: '🇦🇩', dial_code: '+376' },
  { name: 'Angola', code: 'AO', flag: '🇦🇴', dial_code: '+244' },
  { name: 'Anguilla', code: 'AI', flag: '🇦🇮', dial_code: '+1264' },
  { name: 'Antarctica', code: 'AQ', flag: '🇦🇶', dial_code: '+672' },
  { name: 'Antigua and Barbuda', code: 'AG', flag: '🇦🇬', dial_code: '+1268' },
  { name: 'Argentina', code: 'AR', flag: '🇦🇷', dial_code: '+54' },
  { name: 'Armenia', code: 'AM', flag: '🇦🇲', dial_code: '+374' },
  { name: 'Aruba', code: 'AW', flag: '🇦🇼', dial_code: '+297' },
  { name: 'Australia', code: 'AU', flag: '🇦🇺', dial_code: '+61' },
  { name: 'Austria', code: 'AT', flag: '🇦🇹', dial_code: '+43' },
  { name: 'Azerbaijan', code: 'AZ', flag: '🇦🇿', dial_code: '+994' },
  { name: 'Bahamas', code: 'BS', flag: '🇧🇸', dial_code: '+1242' },
  { name: 'Bahrain', code: 'BH', flag: '🇧🇭', dial_code: '+973' },
  { name: 'Bangladesh', code: 'BD', flag: '🇧🇩', dial_code: '+880' },
  { name: 'Barbados', code: 'BB', flag: '🇧🇧', dial_code: '+1246' },
  { name: 'Belarus', code: 'BY', flag: '🇧🇾', dial_code: '+375' },
  { name: 'Belgium', code: 'BE', flag: '🇧🇪', dial_code: '+32' },
  { name: 'Belize', code: 'BZ', flag: '🇧🇿', dial_code: '+501' },
  { name: 'Benin', code: 'BJ', flag: '🇧🇯', dial_code: '+229' },
  { name: 'Bermuda', code: 'BM', flag: '🇧🇲', dial_code: '+1441' },
  { name: 'Bhutan', code: 'BT', flag: '🇧🇹', dial_code: '+975' },
  { name: 'Bolivia', code: 'BO', flag: '🇧🇴', dial_code: '+591' },
  { name: 'Bosnia and Herzegovina', code: 'BA', flag: '🇧🇦', dial_code: '+387' },
  { name: 'Botswana', code: 'BW', flag: '🇧🇼', dial_code: '+267' },
  { name: 'Brazil', code: 'BR', flag: '🇧🇷', dial_code: '+55' },
  { name: 'British Indian Ocean Territory', code: 'IO', flag: '🇮🇴', dial_code: '+246' },
  { name: 'Brunei Darussalam', code: 'BN', flag: '🇧🇳', dial_code: '+673' },
  { name: 'Bulgaria', code: 'BG', flag: '🇧🇬', dial_code: '+359' },
  { name: 'Burkina Faso', code: 'BF', flag: '🇧🇫', dial_code: '+226' },
  { name: 'Burundi', code: 'BI', flag: '🇧🇮', dial_code: '+257' },
  { name: 'Cambodia', code: 'KH', flag: '🇰🇭', dial_code: '+855' },
  { name: 'Cameroon', code: 'CM', flag: '🇨🇲', dial_code: '+237' },
  { name: 'Canada', code: 'CA', flag: '🇨🇦', dial_code: '+1' },
  { name: 'Cape Verde', code: 'CV', flag: '🇨🇻', dial_code: '+238' },
  { name: 'Cayman Islands', code: 'KY', flag: '🇰🇾', dial_code: '+1345' },
  { name: 'Central African Republic', code: 'CF', flag: '🇨🇫', dial_code: '+236' },
  { name: 'Chad', code: 'TD', flag: '🇹🇩', dial_code: '+235' },
  { name: 'Chile', code: 'CL', flag: '🇨🇱', dial_code: '+56' },
  { name: 'China', code: 'CN', flag: '🇨🇳', dial_code: '+86' },
  { name: 'Christmas Island', code: 'CX', flag: '🇨🇽', dial_code: '+61' },
  { name: 'Cocos (Keeling) Islands', code: 'CC', flag: '🇨🇨', dial_code: '+672' },
  { name: 'Colombia', code: 'CO', flag: '🇨🇴', dial_code: '+57' },
  { name: 'Comoros', code: 'KM', flag: '🇰🇲', dial_code: '+269' },
  { name: 'Congo', code: 'CG', flag: '🇨🇬', dial_code: '+242' },
  { name: 'Congo, Democratic Republic', code: 'CD', flag: '🇨🇩', dial_code: '+243' },
  { name: 'Cook Islands', code: 'CK', flag: '🇨🇰', dial_code: '+682' },
  { name: 'Costa Rica', code: 'CR', flag: '🇨🇷', dial_code: '+506' },
  { name: 'Cote D\'Ivoire', code: 'CI', flag: '🇨🇮', dial_code: '+225' },
  { name: 'Croatia', code: 'HR', flag: '🇭🇷', dial_code: '+385' },
  { name: 'Cuba', code: 'CU', flag: '🇨🇺', dial_code: '+53' },
  { name: 'Cyprus', code: 'CY', flag: '🇨🇾', dial_code: '+357' },
  { name: 'Czech Republic', code: 'CZ', flag: '🇨🇿', dial_code: '+420' },
  { name: 'Denmark', code: 'DK', flag: '🇩🇰', dial_code: '+45' },
  { name: 'Djibouti', code: 'DJ', flag: '🇩🇯', dial_code: '+253' },
  { name: 'Dominica', code: 'DM', flag: '🇩🇲', dial_code: '+1767' },
  { name: 'Dominican Republic', code: 'DO', flag: '🇩🇴', dial_code: '+1849' },
  { name: 'Ecuador', code: 'EC', flag: '🇪🇨', dial_code: '+593' },
  { name: 'Egypt', code: 'EG', flag: '🇪🇬', dial_code: '+20' },
  { name: 'El Salvador', code: 'SV', flag: '🇸🇻', dial_code: '+503' },
  { name: 'Equatorial Guinea', code: 'GQ', flag: '🇬🇶', dial_code: '+240' },
  { name: 'Eritrea', code: 'ER', flag: '🇪🇷', dial_code: '+291' },
  { name: 'Estonia', code: 'EE', flag: '🇪🇪', dial_code: '+372' },
  { name: 'Ethiopia', code: 'ET', flag: '🇪🇹', dial_code: '+251' },
  { name: 'Falkland Islands', code: 'FK', flag: '🇫🇰', dial_code: '+500' },
  { name: 'Faroe Islands', code: 'FO', flag: '🇫🇴', dial_code: '+298' },
  { name: 'Fiji', code: 'FJ', flag: '🇫🇯', dial_code: '+679' },
  { name: 'Finland', code: 'FI', flag: '🇫🇮', dial_code: '+358' },
  { name: 'France', code: 'FR', flag: '🇫🇷', dial_code: '+33' },
  { name: 'French Guiana', code: 'GF', flag: '🇬🇫', dial_code: '+594' },
  { name: 'French Polynesia', code: 'PF', flag: '🇵🇫', dial_code: '+689' },
  { name: 'Gabon', code: 'GA', flag: '🇬🇦', dial_code: '+241' },
  { name: 'Gambia', code: 'GM', flag: '🇬🇲', dial_code: '+220' },
  { name: 'Georgia', code: 'GE', flag: '🇬🇪', dial_code: '+995' },
  { name: 'Germany', code: 'DE', flag: '🇩🇪', dial_code: '+49' },
  { name: 'Ghana', code: 'GH', flag: '🇬🇭', dial_code: '+233' },
  { name: 'Gibraltar', code: 'GI', flag: '🇬🇮', dial_code: '+350' },
  { name: 'Greece', code: 'GR', flag: '🇬🇷', dial_code: '+30' },
  { name: 'Greenland', code: 'GL', flag: '🇬🇱', dial_code: '+299' },
  { name: 'Grenada', code: 'GD', flag: '🇬🇩', dial_code: '+1473' },
  { name: 'Guadeloupe', code: 'GP', flag: '🇬🇵', dial_code: '+590' },
  { name: 'Guam', code: 'GU', flag: '🇬🇺', dial_code: '+1671' },
  { name: 'Guatemala', code: 'GT', flag: '🇬🇹', dial_code: '+502' },
  { name: 'Guernsey', code: 'GG', flag: '🇬🇬', dial_code: '+44' },
  { name: 'Guinea', code: 'GN', flag: '🇬🇳', dial_code: '+224' },
  { name: 'Guinea-Bissau', code: 'GW', flag: '🇬🇼', dial_code: '+245' },
  { name: 'Guyana', code: 'GY', flag: '🇬🇾', dial_code: '+592' },
  { name: 'Haiti', code: 'HT', flag: '🇭🇹', dial_code: '+509' },
  { name: 'Holy See (Vatican City State)', code: 'VA', flag: '🇻🇦', dial_code: '+39' },
  { name: 'Honduras', code: 'HN', flag: '🇭🇳', dial_code: '+504' },
  { name: 'Hong Kong', code: 'HK', flag: '🇭🇰', dial_code: '+852' },
  { name: 'Hungary', code: 'HU', flag: '🇭🇺', dial_code: '+36' },
  { name: 'Iceland', code: 'IS', flag: '🇮🇸', dial_code: '+354' },
  { name: 'India', code: 'IN', flag: '🇮🇳', dial_code: '+91' },
  { name: 'Indonesia', code: 'ID', flag: '🇮🇩', dial_code: '+62' },
  { name: 'Iran, Islamic Republic of', code: 'IR', flag: '🇮🇷', dial_code: '+98' },
  { name: 'Iraq', code: 'IQ', flag: '🇮🇶', dial_code: '+964' },
  { name: 'Ireland', code: 'IE', flag: '🇮🇪', dial_code: '+353' },
  { name: 'Isle of Man', code: 'IM', flag: '🇮🇲', dial_code: '+44' },
  { name: 'Israel', code: 'IL', flag: '🇮🇱', dial_code: '+972' },
  { name: 'Italy', code: 'IT', flag: '🇮🇹', dial_code: '+39' },
  { name: 'Jamaica', code: 'JM', flag: '🇯🇲', dial_code: '+1876' },
  { name: 'Japan', code: 'JP', flag: '🇯🇵', dial_code: '+81' },
  { name: 'Jersey', code: 'JE', flag: '🇯🇪', dial_code: '+44' },
  { name: 'Jordan', code: 'JO', flag: '🇯🇴', dial_code: '+962' },
  { name: 'Kazakhstan', code: 'KZ', flag: '🇰🇿', dial_code: '+7' },
  { name: 'Kenya', code: 'KE', flag: '🇰🇪', dial_code: '+254' },
  { name: 'Kiribati', code: 'KI', flag: '🇰🇮', dial_code: '+686' },
  { name: 'Korea, Democratic People\'s Republic of', code: 'KP', flag: '🇰🇵', dial_code: '+850' },
  { name: 'Korea, Republic of', code: 'KR', flag: '🇰🇷', dial_code: '+82' },
  { name: 'Kuwait', code: 'KW', flag: '🇰🇼', dial_code: '+965' },
  { name: 'Kyrgyzstan', code: 'KG', flag: '🇰🇬', dial_code: '+996' },
  { name: 'Lao People\'s Democratic Republic', code: 'LA', flag: '🇱🇦', dial_code: '+856' },
  { name: 'Latvia', code: 'LV', flag: '🇱🇻', dial_code: '+371' },
  { name: 'Lebanon', code: 'LB', flag: '🇱🇧', dial_code: '+961' },
  { name: 'Lesotho', code: 'LS', flag: '🇱🇸', dial_code: '+266' },
  { name: 'Liberia', code: 'LR', flag: '🇱🇷', dial_code: '+231' },
  { name: 'Libyan Arab Jamahiriya', code: 'LY', flag: '🇱🇾', dial_code: '+218' },
  { name: 'Liechtenstein', code: 'LI', flag: '🇱🇮', dial_code: '+423' },
  { name: 'Lithuania', code: 'LT', flag: '🇱🇹', dial_code: '+370' },
  { name: 'Luxembourg', code: 'LU', flag: '🇱🇺', dial_code: '+352' },
  { name: 'Macao', code: 'MO', flag: '🇲🇴', dial_code: '+853' },
  { name: 'Macedonia', code: 'MK', flag: '🇲🇰', dial_code: '+389' },
  { name: 'Madagascar', code: 'MG', flag: '🇲🇬', dial_code: '+261' },
  { name: 'Malawi', code: 'MW', flag: '🇲🇼', dial_code: '+265' },
  { name: 'Malaysia', code: 'MY', flag: '🇲🇾', dial_code: '+60' },
  { name: 'Maldives', code: 'MV', flag: '🇲🇻', dial_code: '+960' },
  { name: 'Mali', code: 'ML', flag: '🇲🇱', dial_code: '+223' },
  { name: 'Malta', code: 'MT', flag: '🇲🇹', dial_code: '+356' },
  { name: 'Marshall Islands', code: 'MH', flag: '🇲🇭', dial_code: '+692' },
  { name: 'Martinique', code: 'MQ', flag: '🇲🇶', dial_code: '+596' },
  { name: 'Mauritania', code: 'MR', flag: '🇲🇷', dial_code: '+222' },
  { name: 'Mauritius', code: 'MU', flag: '🇲🇺', dial_code: '+230' },
  { name: 'Mayotte', code: 'YT', flag: '🇾🇹', dial_code: '+269' },
  { name: 'Mexico', code: 'MX', flag: '🇲🇽', dial_code: '+52' },
  { name: 'Micronesia, Federated States of', code: 'FM', flag: '🇫🇲', dial_code: '+691' },
  { name: 'Moldova, Republic of', code: 'MD', flag: '🇲🇩', dial_code: '+373' },
  { name: 'Monaco', code: 'MC', flag: '🇲🇨', dial_code: '+377' },
  { name: 'Mongolia', code: 'MN', flag: '🇲🇳', dial_code: '+976' },
  { name: 'Montenegro', code: 'ME', flag: '🇲🇪', dial_code: '+382' },
  { name: 'Montserrat', code: 'MS', flag: '🇲🇸', dial_code: '+1664' },
  { name: 'Morocco', code: 'MA', flag: '🇲🇦', dial_code: '+212' },
  { name: 'Mozambique', code: 'MZ', flag: '🇲🇿', dial_code: '+258' },
  { name: 'Myanmar', code: 'MM', flag: '🇲🇲', dial_code: '+95' },
  { name: 'Namibia', code: 'NA', flag: '🇳🇦', dial_code: '+264' },
  { name: 'Nauru', code: 'NR', flag: '🇳🇷', dial_code: '+674' },
  { name: 'Nepal', code: 'NP', flag: '🇳🇵', dial_code: '+977' },
  { name: 'Netherlands', code: 'NL', flag: '🇳🇱', dial_code: '+31' },
  { name: 'Netherlands Antilles', code: 'AN', flag: '🇦🇳', dial_code: '+599' },
  { name: 'New Caledonia', code: 'NC', flag: '🇳🇨', dial_code: '+687' },
  { name: 'New Zealand', code: 'NZ', flag: '🇳🇿', dial_code: '+64' },
  { name: 'Nicaragua', code: 'NI', flag: '🇳🇮', dial_code: '+505' },
  { name: 'Niger', code: 'NE', flag: '🇳🇪', dial_code: '+227' },
  { name: 'Nigeria', code: 'NG', flag: '🇳🇬', dial_code: '+234' },
  { name: 'Niue', code: 'NU', flag: '🇳🇺', dial_code: '+683' },
  { name: 'Norfolk Island', code: 'NF', flag: '🇳🇫', dial_code: '+672' },
  { name: 'Northern Mariana Islands', code: 'MP', flag: '🇲🇵', dial_code: '+1670' },
  { name: 'Norway', code: 'NO', flag: '🇳🇴', dial_code: '+47' },
  { name: 'Oman', code: 'OM', flag: '🇴🇲', dial_code: '+968' },
  { name: 'Pakistan', code: 'PK', flag: '🇵🇰', dial_code: '+92' },
  { name: 'Palau', code: 'PW', flag: '🇵🇼', dial_code: '+680' },
  { name: 'Palestinian Territory, Occupied', code: 'PS', flag: '🇵🇸', dial_code: '+970' },
  { name: 'Panama', code: 'PA', flag: '🇵🇦', dial_code: '+507' },
  { name: 'Papua New Guinea', code: 'PG', flag: '🇵🇬', dial_code: '+675' },
  { name: 'Paraguay', code: 'PY', flag: '🇵🇾', dial_code: '+595' },
  { name: 'Peru', code: 'PE', flag: '🇵🇪', dial_code: '+51' },
  { name: 'Philippines', code: 'PH', flag: '🇵🇭', dial_code: '+63' },
  { name: 'Pitcairn', code: 'PN', flag: '🇵🇳', dial_code: '+872' },
  { name: 'Poland', code: 'PL', flag: '🇵🇱', dial_code: '+48' },
  { name: 'Portugal', code: 'PT', flag: '🇵🇹', dial_code: '+351' },
  { name: 'Puerto Rico', code: 'PR', flag: '🇵🇷', dial_code: '+1' },
  { name: 'Qatar', code: 'QA', flag: '🇶🇦', dial_code: '+974' },
  { name: 'Reunion', code: 'RE', flag: '🇷🇪', dial_code: '+262' },
  { name: 'Romania', code: 'RO', flag: '🇷🇴', dial_code: '+40' },
  { name: 'Russian Federation', code: 'RU', flag: '🇷🇺', dial_code: '+7' },
  { name: 'Rwanda', code: 'RW', flag: '🇷🇼', dial_code: '+250' },
  { name: 'Saint Barthelemy', code: 'BL', flag: '🇧🇱', dial_code: '+590' },
  { name: 'Saint Helena', code: 'SH', flag: '🇸🇭', dial_code: '+290' },
  { name: 'Saint Kitts and Nevis', code: 'KN', flag: '🇰🇳', dial_code: '+1869' },
  { name: 'Saint Lucia', code: 'LC', flag: '🇱🇨', dial_code: '+1758' },
  { name: 'Saint Martin', code: 'MF', flag: '🇲🇫', dial_code: '+590' },
  { name: 'Saint Pierre and Miquelon', code: 'PM', flag: '🇵🇲', dial_code: '+508' },
  { name: 'Saint Vincent and the Grenadines', code: 'VC', flag: '🇻🇨', dial_code: '+1784' },
  { name: 'Samoa', code: 'WS', flag: '🇼🇸', dial_code: '+685' },
  { name: 'San Marino', code: 'SM', flag: '🇸🇲', dial_code: '+378' },
  { name: 'Sao Tome and Principe', code: 'ST', flag: '🇸🇹', dial_code: '+239' },
  { name: 'Saudi Arabia', code: 'SA', flag: '🇸🇦', dial_code: '+966' },
  { name: 'Senegal', code: 'SN', flag: '🇸🇳', dial_code: '+221' },
  { name: 'Serbia', code: 'RS', flag: '🇷🇸', dial_code: '+381' },
  { name: 'Seychelles', code: 'SC', flag: '🇸🇨', dial_code: '+248' },
  { name: 'Sierra Leone', code: 'SL', flag: '🇸🇱', dial_code: '+232' },
  { name: 'Singapore', code: 'SG', flag: '🇸🇬', dial_code: '+65' },
  { name: 'Slovakia', code: 'SK', flag: '🇸🇰', dial_code: '+421' },
  { name: 'Slovenia', code: 'SI', flag: '🇸🇮', dial_code: '+386' },
  { name: 'Solomon Islands', code: 'SB', flag: '🇸🇧', dial_code: '+677' },
  { name: 'Somalia', code: 'SO', flag: '🇸🇴', dial_code: '+252' },
  { name: 'South Africa', code: 'ZA', flag: '🇿🇦', dial_code: '+27' },
  { name: 'South Georgia and the South Sandwich Islands', code: 'GS', flag: '🇬🇸', dial_code: '+500' },
  { name: 'Spain', code: 'ES', flag: '🇪🇸', dial_code: '+34' },
  { name: 'Sri Lanka', code: 'LK', flag: '🇱🇰', dial_code: '+94' },
  { name: 'Sudan', code: 'SD', flag: '🇸🇩', dial_code: '+249' },
  { name: 'Suriname', code: 'SR', flag: '🇸🇷', dial_code: '+597' },
  { name: 'Svalbard and Jan Mayen', code: 'SJ', flag: '🇸🇯', dial_code: '+47' },
  { name: 'Swaziland', code: 'SZ', flag: '🇸🇿', dial_code: '+268' },
  { name: 'Sweden', code: 'SE', flag: '🇸🇪', dial_code: '+46' },
  { name: 'Switzerland', code: 'CH', flag: '🇨🇭', dial_code: '+41' },
  { name: 'Syrian Arab Republic', code: 'SY', flag: '🇸🇾', dial_code: '+963' },
  { name: 'Taiwan', code: 'TW', flag: '🇹🇼', dial_code: '+886' },
  { name: 'Tajikistan', code: 'TJ', flag: '🇹🇯', dial_code: '+992' },
  { name: 'Tanzania, United Republic of', code: 'TZ', flag: '🇹🇿', dial_code: '+255' },
  { name: 'Thailand', code: 'TH', flag: '🇹🇭', dial_code: '+66' },
  { name: 'Timor-Leste', code: 'TL', flag: '🇹🇱', dial_code: '+670' },
  { name: 'Togo', code: 'TG', flag: '🇹🇬', dial_code: '+228' },
  { name: 'Tokelau', code: 'TK', flag: '🇹🇰', dial_code: '+690' },
  { name: 'Tonga', code: 'TO', flag: '🇹🇴', dial_code: '+676' },
  { name: 'Trinidad and Tobago', code: 'TT', flag: '🇹🇹', dial_code: '+1868' },
  { name: 'Tunisia', code: 'TN', flag: '🇹🇳', dial_code: '+216' },
  { name: 'Turkey', code: 'TR', flag: '🇹🇷', dial_code: '+90' },
  { name: 'Turkmenistan', code: 'TM', flag: '🇹🇲', dial_code: '+993' },
  { name: 'Turks and Caicos Islands', code: 'TC', flag: '🇹🇨', dial_code: '+1649' },
  { name: 'Tuvalu', code: 'TV', flag: '🇹🇻', dial_code: '+688' },
  { name: 'Uganda', code: 'UG', flag: '🇺🇬', dial_code: '+256' },
  { name: 'Ukraine', code: 'UA', flag: '🇺🇦', dial_code: '+380' },
  { name: 'United Arab Emirates', code: 'AE', flag: '🇦🇪', dial_code: '+971' },
  { name: 'United Kingdom', code: 'GB', flag: '🇬🇧', dial_code: '+44' },
  { name: 'United States', code: 'US', flag: '🇺🇸', dial_code: '+1' },
  { name: 'United States Minor Outlying Islands', code: 'UM', flag: '🇺🇲', dial_code: '+1' },
  { name: 'Uruguay', code: 'UY', flag: '🇺🇾', dial_code: '+598' },
  { name: 'Uzbekistan', code: 'UZ', flag: '🇺🇿', dial_code: '+998' },
  { name: 'Vanuatu', code: 'VU', flag: '🇻🇺', dial_code: '+678' },
  { name: 'Venezuela', code: 'VE', flag: '🇻🇪', dial_code: '+58' },
  { name: 'Viet Nam', code: 'VN', flag: '🇻🇳', dial_code: '+84' },
  { name: 'Virgin Islands, British', code: 'VG', flag: '🇻🇬', dial_code: '+1284' },
  { name: 'Virgin Islands, U.S.', code: 'VI', flag: '🇻🇮', dial_code: '+1340' },
  { name: 'Wallis and Futuna', code: 'WF', flag: '🇼🇫', dial_code: '+681' },
  { name: 'Western Sahara', code: 'EH', flag: '🇪🇭', dial_code: '+212' },
  { name: 'Yemen', code: 'YE', flag: '🇾🇪', dial_code: '+967' },
  { name: 'Zambia', code: 'ZM', flag: '🇿🇲', dial_code: '+260' },
  { name: 'Zimbabwe', code: 'ZW', flag: '🇿🇼', dial_code: '+263' },
];

interface CountrySelectorProps {
  selectedCountry: Country;
  onSelectCountry: (country: Country) => void;
}

export const CountrySelector: React.FC<CountrySelectorProps> = ({
  selectedCountry,
  onSelectCountry,
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const textSecondaryColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = useThemeColor({}, 'tint');

  // Filter countries based on search query
  const filteredCountries = useMemo(() => {
    if (!searchQuery.trim()) {
      return countries;
    }
    const query = searchQuery.toLowerCase();
    return countries.filter(
      (country) =>
        country.name.toLowerCase().includes(query) ||
        country.code.toLowerCase().includes(query) ||
        country.dial_code.includes(query)
    );
  }, [searchQuery]);

  const handleSelect = (country: Country) => {
    onSelectCountry(country);
    setModalVisible(false);
    setSearchQuery('');
  };

  const handleModalClose = () => {
    setModalVisible(false);
    setSearchQuery('');
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.selectorContainer, { borderColor }]}
        onPress={() => setModalVisible(true)}
      >
        <ThemedText style={styles.flagText}>{selectedCountry.flag}</ThemedText>
        <View style={styles.countryTextContainer}>
          <ThemedText style={styles.countryNameText} numberOfLines={1}>
            {selectedCountry.name}
          </ThemedText>
          <ThemedText style={[styles.countryCodeText, { color: textSecondaryColor }]}>
            ({selectedCountry.code})
          </ThemedText>
        </View>
        <Ionicons name="chevron-down" size={16} color={textColor} />
      </TouchableOpacity>

      <Modal
        animationType="slide"
        transparent={false}
        visible={modalVisible}
        onRequestClose={handleModalClose}
      >
        <View style={[styles.modalContainer, { backgroundColor }]}>
          {/* Header */}
          <View style={[styles.modalHeader, { borderBottomColor: borderColor }]}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleModalClose}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>
            <ThemedText style={styles.modalTitle}>{Strings.countrySelector.title}</ThemedText>
            <View style={styles.placeholder} />
          </View>

          {/* Search Input */}
          <View style={[styles.searchContainer, { borderColor }]}>
            <Ionicons name="search" size={20} color={textSecondaryColor} />
            <TextInput
              style={[styles.searchInput, { color: textColor }]}
              placeholder={Strings.countrySelector.searchPlaceholder}
              placeholderTextColor={textSecondaryColor}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color={textSecondaryColor} />
              </TouchableOpacity>
            )}
          </View>

          {/* Countries List */}
          <FlatList
            data={filteredCountries}
            keyExtractor={(item) => item.code}
            style={styles.countriesList}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.countryItem,
                  selectedCountry.code === item.code && {
                    backgroundColor: primaryColor + '20',
                  },
                ]}
                onPress={() => handleSelect(item)}
              >
                <View style={styles.countryContent}>
                  <ThemedText style={styles.flagText}>{item.flag}</ThemedText>
                  <View style={styles.countryInfo}>
                    <ThemedText style={styles.countryName}>
                      {item.name} ({item.code})
                    </ThemedText>
                    <ThemedText style={[styles.countryDialCode, { color: textSecondaryColor }]}>
                      {item.dial_code}
                    </ThemedText>
                  </View>
                </View>
                {selectedCountry.code === item.code && (
                  <Ionicons name="checkmark" size={20} color={primaryColor} />
                )}
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => (
              <View style={[styles.separator, { backgroundColor: borderColor }]} />
            )}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  selectorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    height: 56,
    width: '100%',
  },
  flagText: {
    fontSize: 20,
    marginRight: 8,
  },
  countryTextContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  countryNameText: {
    fontWeight: '500',
    fontSize: 14,
    marginRight: 4,
    flex: 1,
  },
  countryCodeText: {
    fontWeight: '400',
    fontSize: 12,
  },
  modalContainer: {
    flex: 1,
    paddingTop: 50,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 34, // Same width as close button
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 15,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    padding: 0,
  },
  countriesList: {
    flex: 1,
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  countryContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  countryInfo: {
    flex: 1,
    marginLeft: 12,
  },
  countryName: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  countryDialCode: {
    fontSize: 12,
    fontWeight: '400',
  },
  separator: {
    height: 1,
    marginLeft: 52, // Align with country name
  },
});

export default CountrySelector; 