import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2 } from "lucide-react";
import { emptyContact } from "@/lib/portfolioContacts";

// Edits the list of client contacts on a portfolio. The first one is the main contact.
export default function PortfolioContactsEditor({ contacts = [], onChange }) {
  const update = (index, key, value) =>
    onChange(contacts.map((c, i) => (i === index ? { ...c, [key]: value } : c)));
  const remove = (index) => onChange(contacts.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      {contacts.map((c, i) => (
        <div key={i} className="bg-accent/40 border border-border rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {i === 0 ? "Main contact" : `Contact ${i + 1}`}
            </p>
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label="Remove contact"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-accent transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <Input value={c.name || ""} onChange={e => update(i, "name", e.target.value)} placeholder="Name" />
          <Input value={c.role || ""} onChange={e => update(i, "role", e.target.value)} placeholder="Role (e.g. Project manager, Billing)" />
          <Input type="tel" value={c.phone || ""} onChange={e => update(i, "phone", e.target.value)} placeholder="Phone (555) 123-4567" />
          <Input type="email" value={c.email || ""} onChange={e => update(i, "email", e.target.value)} placeholder="Email" />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => onChange([...contacts, emptyContact()])}>
        <Plus className="w-4 h-4 mr-1" /> Add contact
      </Button>
    </div>
  );
}