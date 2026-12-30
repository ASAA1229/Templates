import type { OwnerView } from "@asaa/contracts";

/**
 * True for the roles that may change the catalog, approve templates, manage people and read the audit log.
 * Display only: it hides controls the server would refuse. Every permission is still checked by the API.
 */
export function isManager(owner: Pick<OwnerView, "role"> | null | undefined): boolean {
  return owner?.role === "OWNER" || owner?.role === "ADMIN";
}
