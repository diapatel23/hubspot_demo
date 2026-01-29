export const CSV_TO_HUBSPOT_MAPPING = {
  deal: {
    "Booking Number": ["deal_id", "bkg___date_"],
    "Booking Date": ["createdate", "booking_date"],

    "Guest 1 Last Name - Guest 2 Last Name - Sail Date - Booking Number":
      "dealname",

    "Status": "dealstage",
    "Group Number": "group_number",
    "Guest Form Complete": "guest_form_complete",
    "Cruise Name": "cruise_name",
    "From": "cruise_from",
    "To": "cruise_to",
    "Sail Date": ["sail_date", "departure_date"],

    "Deposit Due": "deposit_due",
    "Deposit Due Date": "deposit_due_date",
    "Balance Due": "balance_due",
    "Balance Due Date": ["balance_due_date", "final_payment_due_date"],

    "Gross Price": ["gross_price", "amount"],

    "Currency": "deal_currency_code",
    "Commission": "commission",   
    "Paid To Date": "paid_to_date",

    "Guest 1 Email": ["guest_1_email", "traveler_1___email"],
    "Guest 1 Has Insurance": "guest_1_has_insurance",
    "Guest 1 Birth Date": "guest_1_birth_date",
    "Guest 2 Birth Date": "guest_2_birth_date",
    "Guest 2 Phone": "guest_2_phone",

    "Guest 1 First Name + Guest 1 Middle Name + Guest 1 Last Name":
      "traveler_1",
    "Guest 2 First Name + Guest 2 Middle Name + Guest 2 Last Name":
      "traveler_2",
  },

  guest1: {
    "Guest 1 First Name": "firstname",
    "Guest 1 Last Name": "lastname",
    "Guest 1 Middle Name": "middle_name",
    "Guest 1 Email": "email",
    "Guest 1 Address 1": "address",
    "Guest 1 Address 2": "address2",
    "Guest 1 City": "city",
    "Guest 1 State Province": "viking_state",
    "Guest 1 Zip Postal Code": "zip",
    "Guest 1 Phone": "phone",
    "Guest 1 Birth Date": "birth_date",
    "Guest 1 Has Insurance": "has_insurance",
    "Booking Number": "booking_number",
  },

  guest2: {
    "Guest 2 First Name": "firstname",
    "Guest 2 Last Name": "lastname",
    "Guest 2 Middle Name": "middle_name",
    "Guest 2 Email": "email",
    "Guest 2 Address 1": "address",
    "Guest 2 Address 2": "address2",
    "Guest 2 City": "city",
    "Guest 2 State Province": "viking_state",
    "Guest 2 Zip Postal Code": "zip",
    "Guest 2 Phone": "phone",
    "Guest 2 Birth Date": "birth_date",
    "Guest 2 Has Insurance": "has_insurance",
    "Booking Number": "booking_number",
  },
} as const;


export const HUBSPOT_DATE_FIELDS = new Set([
  "booking_date",
  "createdate",
  "deposit_due_date",
  "balance_due_date",
  "final_payment_due_date",
  "guest_1_birth_date",
  "guest_2_birth_date",
  "sail_date",
  "departure_date",
  "birth_date"
]);


export const dealStageMap: Record<string, string> = {
  "Option": "2697728751",
  "Confirmed": "2696727235",
  Final: "2696727236",
  Canceled: "2696727237",
  Past: "2696727238",
};


