export type Entry = {
  id: string;
  serial: string;
  amount: number;
  city: string;
  date: string;
  story: string;
  photo: string;
  profile?: string | null;
  alias?: string | null;
};
export const amounts = [5, 10, 20, 50, 100];
export const normalize = (value: string) =>
  value.toUpperCase().replace(/[\s-]/g, "");
export const valid = (serial: string) => /^[A-Z]{2}\d{8}$/.test(serial);
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Pacific/Auckland" });
export function validate(e: Entry) {
  if (!valid(e.serial)) return "Enter two letters followed by eight digits.";
  if (
    !amounts.includes(e.amount) ||
    !e.city.trim() ||
    e.city.length > 70 ||
    e.story.length > 500
  )
    return "Check the denomination, city and description.";
  if (
    !/^\d{4}-\d\d-\d\d$/.test(e.date) ||
    e.date > today() ||
    e.date < "1967-07-10" ||
    new Date(e.date).toJSON()?.slice(0, 10) !== e.date
  )
    return "Choose a valid date up to today.";
  if (
    e.photo &&
    (e.photo.length > 1400000 ||
      !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(e.photo))
  )
    return "Choose a smaller JPEG photo.";
}
