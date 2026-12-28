/** IANA zone select, on the saved value. */
export default function TimezoneSelect({ zones, value }: { zones: string[]; value: string }) {
  return (
    <select className="field-input" id="timezone" name="timezone" defaultValue={value}>
      {zones.map((z) => (
        <option key={z} value={z}>
          {z.replaceAll("_", " ")}
        </option>
      ))}
    </select>
  );
}
