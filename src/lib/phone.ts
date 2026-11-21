/**
 * Phone numbers with a country calling code, so customers from abroad can be recorded.
 * The API stores numbers as E.164 (+94771234567) and matches customers by them
 * (backend src/domain/phone.js); this composes that form from a country and the
 * number as typed.
 */

/** Countries and territories with their calling codes, by English name. */
// prettier-ignore
const REGIONS: [region: string, dialCode: string, name: string][] = [
  ['AF', '93', 'Afghanistan'],
  ['AX', '358', 'Åland Islands'],
  ['AL', '355', 'Albania'],
  ['DZ', '213', 'Algeria'],
  ['AS', '1', 'American Samoa'],
  ['AD', '376', 'Andorra'],
  ['AO', '244', 'Angola'],
  ['AI', '1', 'Anguilla'],
  ['AG', '1', 'Antigua and Barbuda'],
  ['AR', '54', 'Argentina'],
  ['AM', '374', 'Armenia'],
  ['AW', '297', 'Aruba'],
  ['AU', '61', 'Australia'],
  ['AT', '43', 'Austria'],
  ['AZ', '994', 'Azerbaijan'],
  ['BS', '1', 'Bahamas'],
  ['BH', '973', 'Bahrain'],
  ['BD', '880', 'Bangladesh'],
  ['BB', '1', 'Barbados'],
  ['BY', '375', 'Belarus'],
  ['BE', '32', 'Belgium'],
  ['BZ', '501', 'Belize'],
  ['BJ', '229', 'Benin'],
  ['BM', '1', 'Bermuda'],
  ['BT', '975', 'Bhutan'],
  ['BO', '591', 'Bolivia'],
  ['BA', '387', 'Bosnia and Herzegovina'],
  ['BW', '267', 'Botswana'],
  ['BR', '55', 'Brazil'],
  ['IO', '246', 'British Indian Ocean Territory'],
  ['VG', '1', 'British Virgin Islands'],
  ['BN', '673', 'Brunei'],
  ['BG', '359', 'Bulgaria'],
  ['BF', '226', 'Burkina Faso'],
  ['BI', '257', 'Burundi'],
  ['KH', '855', 'Cambodia'],
  ['CM', '237', 'Cameroon'],
  ['CA', '1', 'Canada'],
  ['CV', '238', 'Cape Verde'],
  ['BQ', '599', 'Caribbean Netherlands'],
  ['KY', '1', 'Cayman Islands'],
  ['CF', '236', 'Central African Republic'],
  ['TD', '235', 'Chad'],
  ['CL', '56', 'Chile'],
  ['CN', '86', 'China'],
  ['CX', '61', 'Christmas Island'],
  ['CC', '61', 'Cocos (Keeling) Islands'],
  ['CO', '57', 'Colombia'],
  ['KM', '269', 'Comoros'],
  ['CG', '242', 'Congo - Brazzaville'],
  ['CD', '243', 'Congo - Kinshasa'],
  ['CK', '682', 'Cook Islands'],
  ['CR', '506', 'Costa Rica'],
  ['HR', '385', 'Croatia'],
  ['CU', '53', 'Cuba'],
  ['CW', '599', 'Curaçao'],
  ['CY', '357', 'Cyprus'],
  ['CZ', '420', 'Czechia'],
  ['CI', '225', 'Côte d’Ivoire'],
  ['DK', '45', 'Denmark'],
  ['DJ', '253', 'Djibouti'],
  ['DM', '1', 'Dominica'],
  ['DO', '1', 'Dominican Republic'],
  ['EC', '593', 'Ecuador'],
  ['EG', '20', 'Egypt'],
  ['SV', '503', 'El Salvador'],
  ['GQ', '240', 'Equatorial Guinea'],
  ['ER', '291', 'Eritrea'],
  ['EE', '372', 'Estonia'],
  ['SZ', '268', 'Eswatini'],
  ['ET', '251', 'Ethiopia'],
  ['FK', '500', 'Falkland Islands'],
  ['FO', '298', 'Faroe Islands'],
  ['FJ', '679', 'Fiji'],
  ['FI', '358', 'Finland'],
  ['FR', '33', 'France'],
  ['GF', '594', 'French Guiana'],
  ['PF', '689', 'French Polynesia'],
  ['GA', '241', 'Gabon'],
  ['GM', '220', 'Gambia'],
  ['GE', '995', 'Georgia'],
  ['DE', '49', 'Germany'],
  ['GH', '233', 'Ghana'],
  ['GI', '350', 'Gibraltar'],
  ['GR', '30', 'Greece'],
  ['GL', '299', 'Greenland'],
  ['GD', '1', 'Grenada'],
  ['GP', '590', 'Guadeloupe'],
  ['GU', '1', 'Guam'],
  ['GT', '502', 'Guatemala'],
  ['GG', '44', 'Guernsey'],
  ['GN', '224', 'Guinea'],
  ['GW', '245', 'Guinea-Bissau'],
  ['GY', '592', 'Guyana'],
  ['HT', '509', 'Haiti'],
  ['HN', '504', 'Honduras'],
  ['HK', '852', 'Hong Kong'],
  ['HU', '36', 'Hungary'],
  ['IS', '354', 'Iceland'],
  ['IN', '91', 'India'],
  ['ID', '62', 'Indonesia'],
  ['IR', '98', 'Iran'],
  ['IQ', '964', 'Iraq'],
  ['IE', '353', 'Ireland'],
  ['IM', '44', 'Isle of Man'],
  ['IL', '972', 'Israel'],
  ['IT', '39', 'Italy'],
  ['JM', '1', 'Jamaica'],
  ['JP', '81', 'Japan'],
  ['JE', '44', 'Jersey'],
  ['JO', '962', 'Jordan'],
  ['KZ', '7', 'Kazakhstan'],
  ['KE', '254', 'Kenya'],
  ['KI', '686', 'Kiribati'],
  ['XK', '383', 'Kosovo'],
  ['KW', '965', 'Kuwait'],
  ['KG', '996', 'Kyrgyzstan'],
  ['LA', '856', 'Laos'],
  ['LV', '371', 'Latvia'],
  ['LB', '961', 'Lebanon'],
  ['LS', '266', 'Lesotho'],
  ['LR', '231', 'Liberia'],
  ['LY', '218', 'Libya'],
  ['LI', '423', 'Liechtenstein'],
  ['LT', '370', 'Lithuania'],
  ['LU', '352', 'Luxembourg'],
  ['MO', '853', 'Macao'],
  ['MG', '261', 'Madagascar'],
  ['MW', '265', 'Malawi'],
  ['MY', '60', 'Malaysia'],
  ['MV', '960', 'Maldives'],
  ['ML', '223', 'Mali'],
  ['MT', '356', 'Malta'],
  ['MH', '692', 'Marshall Islands'],
  ['MQ', '596', 'Martinique'],
  ['MR', '222', 'Mauritania'],
  ['MU', '230', 'Mauritius'],
  ['YT', '262', 'Mayotte'],
  ['MX', '52', 'Mexico'],
  ['FM', '691', 'Micronesia'],
  ['MD', '373', 'Moldova'],
  ['MC', '377', 'Monaco'],
  ['MN', '976', 'Mongolia'],
  ['ME', '382', 'Montenegro'],
  ['MS', '1', 'Montserrat'],
  ['MA', '212', 'Morocco'],
  ['MZ', '258', 'Mozambique'],
  ['MM', '95', 'Myanmar'],
  ['NA', '264', 'Namibia'],
  ['NR', '674', 'Nauru'],
  ['NP', '977', 'Nepal'],
  ['NL', '31', 'Netherlands'],
  ['NC', '687', 'New Caledonia'],
  ['NZ', '64', 'New Zealand'],
  ['NI', '505', 'Nicaragua'],
  ['NE', '227', 'Niger'],
  ['NG', '234', 'Nigeria'],
  ['NU', '683', 'Niue'],
  ['NF', '672', 'Norfolk Island'],
  ['KP', '850', 'North Korea'],
  ['MK', '389', 'North Macedonia'],
  ['MP', '1', 'Northern Mariana Islands'],
  ['NO', '47', 'Norway'],
  ['OM', '968', 'Oman'],
  ['PK', '92', 'Pakistan'],
  ['PW', '680', 'Palau'],
  ['PS', '970', 'Palestine'],
  ['PA', '507', 'Panama'],
  ['PG', '675', 'Papua New Guinea'],
  ['PY', '595', 'Paraguay'],
  ['PE', '51', 'Peru'],
  ['PH', '63', 'Philippines'],
  ['PL', '48', 'Poland'],
  ['PT', '351', 'Portugal'],
  ['PR', '1', 'Puerto Rico'],
  ['QA', '974', 'Qatar'],
  ['RO', '40', 'Romania'],
  ['RU', '7', 'Russia'],
  ['RW', '250', 'Rwanda'],
  ['RE', '262', 'Réunion'],
  ['WS', '685', 'Samoa'],
  ['SM', '378', 'San Marino'],
  ['SA', '966', 'Saudi Arabia'],
  ['SN', '221', 'Senegal'],
  ['RS', '381', 'Serbia'],
  ['SC', '248', 'Seychelles'],
  ['SL', '232', 'Sierra Leone'],
  ['SG', '65', 'Singapore'],
  ['SX', '1', 'Sint Maarten'],
  ['SK', '421', 'Slovakia'],
  ['SI', '386', 'Slovenia'],
  ['SB', '677', 'Solomon Islands'],
  ['SO', '252', 'Somalia'],
  ['ZA', '27', 'South Africa'],
  ['KR', '82', 'South Korea'],
  ['SS', '211', 'South Sudan'],
  ['ES', '34', 'Spain'],
  ['LK', '94', 'Sri Lanka'],
  ['BL', '590', 'St Barthélemy'],
  ['SH', '290', 'St Helena'],
  ['KN', '1', 'St Kitts and Nevis'],
  ['LC', '1', 'St Lucia'],
  ['MF', '590', 'St Martin'],
  ['PM', '508', 'St Pierre and Miquelon'],
  ['VC', '1', 'St Vincent and the Grenadines'],
  ['SD', '249', 'Sudan'],
  ['SR', '597', 'Suriname'],
  ['SJ', '47', 'Svalbard and Jan Mayen'],
  ['SE', '46', 'Sweden'],
  ['CH', '41', 'Switzerland'],
  ['SY', '963', 'Syria'],
  ['ST', '239', 'São Tomé and Príncipe'],
  ['TW', '886', 'Taiwan'],
  ['TJ', '992', 'Tajikistan'],
  ['TZ', '255', 'Tanzania'],
  ['TH', '66', 'Thailand'],
  ['TL', '670', 'Timor-Leste'],
  ['TG', '228', 'Togo'],
  ['TK', '690', 'Tokelau'],
  ['TO', '676', 'Tonga'],
  ['TT', '1', 'Trinidad and Tobago'],
  ['TN', '216', 'Tunisia'],
  ['TM', '993', 'Turkmenistan'],
  ['TC', '1', 'Turks and Caicos Islands'],
  ['TV', '688', 'Tuvalu'],
  ['TR', '90', 'Türkiye'],
  ['VI', '1', 'US Virgin Islands'],
  ['UG', '256', 'Uganda'],
  ['UA', '380', 'Ukraine'],
  ['AE', '971', 'United Arab Emirates'],
  ['GB', '44', 'United Kingdom'],
  ['US', '1', 'United States'],
  ['UY', '598', 'Uruguay'],
  ['UZ', '998', 'Uzbekistan'],
  ['VU', '678', 'Vanuatu'],
  ['VA', '39', 'Vatican City'],
  ['VE', '58', 'Venezuela'],
  ['VN', '84', 'Vietnam'],
  ['WF', '681', 'Wallis and Futuna'],
  ['EH', '212', 'Western Sahara'],
  ['YE', '967', 'Yemen'],
  ['ZM', '260', 'Zambia'],
  ['ZW', '263', 'Zimbabwe'],
];

/** The country a calling code shared by several means when nothing else says. */
const PRIMARY: Record<string, string> = {
  '1': 'US',
  '7': 'RU',
  '39': 'IT',
  '44': 'GB',
  '47': 'NO',
  '61': 'AU',
  '212': 'MA',
  '262': 'RE',
  '358': 'FI',
  '590': 'GP',
  '599': 'CW',
};

/** Countries whose numbers keep their leading 0 after the calling code. */
const KEEPS_LEADING_ZERO = new Set(['39', '378']);

export interface Country {
  region: string;
  dialCode: string;
  name: string;
  flag: string;
}

const flagOf = (region: string) =>
  String.fromCodePoint(...[...region].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

const COUNTRIES: Country[] = REGIONS.map(([region, dialCode, name]) => ({
  region,
  dialCode,
  name,
  flag: flagOf(region),
}));

/** Every country, by name. */
export const countries = () => COUNTRIES;

export function countryByRegion(region: string): Country | undefined {
  return countries().find((c) => c.region === region);
}

/** The country to show for a calling code: the main one when several share it. */
export function regionForDialCode(dialCode: string): string {
  return PRIMARY[dialCode] ?? REGIONS.find(([, code]) => code === dialCode)?.[0] ?? PRIMARY['1']!;
}

const compact = (input: string) => input.trim().replace(/[\s\-().]/g, '');

/** Whether the number as typed already carries its own country code (+44…, 0044…). */
export const isInternational = (input: string) => /^(\+|00)/.test(compact(input));

/**
 * The number in E.164, from the country's calling code and the number as typed
 * ("077 123 4567" with 94 → "+94771234567"). A number typed with + or 00 keeps its own
 * code. Null if it is not a plausible phone number.
 */
export function toE164(dialCode: string, input: string): string | null {
  const typed = compact(input);
  let e164: string | null = null;
  if (/^\+\d+$/.test(typed)) e164 = typed;
  else if (/^00\d+$/.test(typed)) e164 = `+${typed.slice(2)}`;
  else if (/^\d+$/.test(typed)) {
    const national = KEEPS_LEADING_ZERO.has(dialCode) ? typed : typed.replace(/^0/, '');
    e164 = `+${dialCode}${national}`;
  }
  return e164 && /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

/**
 * Splits a stored number into the country to select and the rest, for editing
 * ("+447700900123" → GB and "7700900123"). Calling codes are 1–3 digits and none is
 * the start of another, so the first that matches is the one.
 */
export function splitE164(
  phone: string | null | undefined,
  fallbackDialCode: string,
): { region: string; national: string } {
  const fallback = { region: regionForDialCode(fallbackDialCode), national: '' };
  if (!phone) return fallback;
  if (!phone.startsWith('+')) return { ...fallback, national: phone };
  const digits = phone.slice(1);
  for (const length of [1, 2, 3]) {
    const code = digits.slice(0, length);
    if (REGIONS.some(([, dial]) => dial === code)) {
      return { region: regionForDialCode(code), national: digits.slice(length) };
    }
  }
  return { ...fallback, national: phone };
}
