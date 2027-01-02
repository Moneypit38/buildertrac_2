// A portfolio can have several client contacts. The first one is the main contact,
// and is also mirrored into the older single-contact fields (contact_name, contact_email,
// contact_phone) so shared links and older views still show a number to call.

export const emptyContact = () => ({ name: "", role: "", phone: "", email: "" });

export function cleanContacts(list) {
  return (Array.isArray(list) ? list : [])
    .map(c => ({
      name: String(c?.name || "").trim(),
      role: String(c?.role || "").trim(),
      phone: String(c?.phone || "").trim(),
      email: String(c?.email || "").trim(),
    }))
    .filter(c => c.name || c.phone || c.email);
}

// Contacts to show or edit: the list, or the old single contact if none was saved yet.
export function getPortfolioContacts(portfolio) {
  if (!portfolio) return [];
  const list = cleanContacts(portfolio.contacts);
  if (list.length) return list;
  return cleanContacts([{ name: portfolio.contact_name, phone: portfolio.contact_phone, email: portfolio.contact_email }]);
}

export function contactsPayload(contacts) {
  const clean = cleanContacts(contacts);
  const main = clean[0] || {};
  return {
    contacts: clean,
    contact_name: main.name || "",
    contact_phone: main.phone || "",
    contact_email: main.email || "",
  };
}