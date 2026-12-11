import type { Metadata } from "next";
import { TournamentsAdminBoard } from "@/components/admin/TournamentsAdminBoard";
import { getAuthSession } from "@/lib/auth/session";
import { canManageSystem } from "@/lib/auth/roles";
import {
  listAdminTournamentRecords,
  listTournamentMatchOpsSignals,
} from "@/lib/db/admin-queries";
import { loadUserAuthorization } from "@/lib/rbac/queries";
import { hasEffectivePermission } from "@/lib/rbac/admin-access";

export const metadata: Metadata = {
  title: "Turniere",
};

export default async function AdminTournamentsPage() {
  const [tournaments, session] = await Promise.all([
    listAdminTournamentRecords(),
    getAuthSession(),
  ]);
  const matchOps = await listTournamentMatchOpsSignals(
    tournaments.map((tournament) => tournament.id),
  );
  const authorization = session
    ? await loadUserAuthorization(session.user.id)
    : { permissions: [] as const };
  const permissionSet = new Set(authorization.permissions);
  const isSuperAdmin = session ? canManageSystem(session.user.role) : false;

  return (
    <TournamentsAdminBoard
      tournaments={tournaments}
      matchOps={matchOps}
      capabilities={{
        canManageTournaments: hasEffectivePermission(
          permissionSet,
          "tournaments.manage",
          isSuperAdmin,
        ),
        canViewApplications: hasEffectivePermission(
          permissionSet,
          "applications.view",
          isSuperAdmin,
        ),
      }}
    />
  );
}
