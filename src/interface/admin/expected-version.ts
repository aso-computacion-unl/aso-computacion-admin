// Pure on purpose: the client form hook imports the field name from here (registrations-followups-2 S1).

/** The FormData field a form opened on a stored row sends the version it read in (an ISO instant). */
export const EXPECTED_VERSION_FIELD = "expectedVersion";

/** The version a save names, or `undefined` when the form sent none or something that is not an instant. */
export function readExpectedVersion(formData: FormData): Date | undefined {
  const value = formData.get(EXPECTED_VERSION_FIELD);

  if (typeof value !== "string" || value === "") {
    return undefined;
  }

  const version = new Date(value);

  return Number.isNaN(version.getTime()) ? undefined : version;
}
