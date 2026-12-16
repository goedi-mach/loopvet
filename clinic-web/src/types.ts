export interface Client {
  id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  street: string | null
  city: string | null
  state: string | null
  zip: string | null
  status: string | null
  archived: boolean
  event_date: string | null
  created_at: string
  notes: string | null
  snip_interest: boolean | null
  preferred_language: string | null
}

export interface Pet {
  id: string
  client_id: string
  name: string
  species: string | null
  breed: string | null
  age: number | null
  age_unit: string | null
  weight: number | null
  sex: string | null
  altered: string | null
  microchipped: string | null
  microchip_number: string | null
  colors_markings: string | null
  archived: boolean
  archive_reason: string | null
  archive_note: string | null
  photo_updated_at: string | null
  tags: string[] | null
  birth_year: number | null
  birth_month: number | null
  birth_estimated: boolean | null
  // ACE (rabies submission) codes: guessed from the owner's words, confirmed at check-in
  ace_breed_code: string | null
  ace_color_code: string | null
  ace_confirmed: boolean | null
  ace_confirmed_at: string | null
}

// A pet as the Clinic search returns it (just what the results list shows)
export type SearchPet = Pick<Pet, 'id' | 'name' | 'species' | 'birth_year' | 'birth_month' | 'birth_estimated' | 'age' | 'age_unit' | 'tags'>

export interface Vaccination {
  id: string
  pet_id: string
  vaccine_name: string
  lot_number: string | null
  date_given: string | null
  next_due: string | null
  administered_by: string | null
  rabies_tag_number: string | null
  serial_number: string | null
  colors_markings: string | null
  product_name: string | null
  manufacturer: string | null
  usda_duration: string | null
  dose_type: string | null
  exp_date: string | null
}

export interface VaccineDeferral {
  id: string
  pet_id: string
  vaccine: string
  note: string | null
  deferred_on: string
  resolved_on: string | null
  cleared_manually: boolean
}

export interface VaccineLot {
  id: string
  vaccine_type: string
  label: string
  lot_number: string
  active: boolean
  manufacturer: string | null
  product_name: string | null // printed on rabies certificates, e.g. 'IMRAB 3'
  exp_date: string | null
}

export interface EventRow {
  id: string
  event_date: string
  start_time: string
  end_time: string | null
  location: string
  clinic_type: string | null
  completed: boolean
}

export interface Attachment {
  id: string
  client_id: string
  pet_id: string | null
  storage_path: string
  display_name: string
  uploaded_by: string | null
  uploaded_at: string
}