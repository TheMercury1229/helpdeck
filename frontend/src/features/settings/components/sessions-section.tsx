"use client";

import { formatDistanceToNow } from "date-fns";
import {
  GlobeIcon,
  MonitorIcon,
  RefreshCwIcon,
  SmartphoneIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { parseUserAgentSummary } from "@/features/settings/lib/utils";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export interface SessionRecord {
  id: string;
  token: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  expiresAt: string | Date;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export function SessionsSection({
  initialSessions,
  currentSessionToken,
}: {
  initialSessions: SessionRecord[];
  currentSessionToken: string;
}) {
  const [sessions, setSessions] = useState<SessionRecord[]>(initialSessions);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [revokingToken, setRevokingToken] = useState<string | null>(null);
  const [isRevokingOthers, setIsRevokingOthers] = useState(false);

  const otherSessionsCount = sessions.filter(
    (session) => session.token !== currentSessionToken,
  ).length;

  async function handleRefresh() {
    setIsRefreshing(true);
    try {
      const { data, error } = await authClient.listSessions();
      if (error) {
        toast.error(error.message ?? "Failed to refresh active sessions.");
        return;
      }
      setSessions(data ?? []);
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleRevokeSession(token: string) {
    setRevokingToken(token);
    try {
      const { error } = await authClient.revokeSession({ token });
      if (error) {
        toast.error(error.message ?? "Failed to revoke session.");
        return;
      }
      setSessions((prev) => prev.filter((item) => item.token !== token));
      toast.success("Session revoked.");
    } finally {
      setRevokingToken(null);
    }
  }

  async function handleRevokeOtherSessions() {
    setIsRevokingOthers(true);
    try {
      const { error } = await authClient.revokeOtherSessions();
      if (error) {
        toast.error(error.message ?? "Failed to revoke other sessions.");
        return;
      }
      setSessions((prev) =>
        prev.filter((item) => item.token === currentSessionToken),
      );
      toast.success("Signed out of all other devices.");
    } finally {
      setIsRevokingOthers(false);
    }
  }

  return (
    <section
      aria-labelledby="active-sessions-heading"
      className="flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2
            id="active-sessions-heading"
            className="text-lg font-semibold tracking-tight"
          >
            Active Sessions
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage the browsers and devices currently signed into your account.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {otherSessionsCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={isRevokingOthers || isRefreshing}
              onClick={handleRevokeOtherSessions}
            >
              {isRevokingOthers && <Spinner data-icon="inline-start" />}
              Revoke other sessions
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full"
            disabled={isRefreshing}
            onClick={handleRefresh}
          >
            <RefreshCwIcon
              data-icon="inline-start"
              className={cn(isRefreshing && "animate-spin")}
            />
            Refresh
          </Button>
        </div>
      </div>

      {sessions.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <GlobeIcon />
                </EmptyMedia>
                <EmptyTitle>No active sessions found.</EmptyTitle>
                <EmptyDescription>
                  Browsers and devices currently signed into your account will
                  appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <ItemGroup className="gap-3">
          {sessions.map((session) => {
            const isCurrent = session.token === currentSessionToken;
            const { title, deviceType } = parseUserAgentSummary(
              session.userAgent,
            );
            const DeviceIcon =
              deviceType === "mobile"
                ? SmartphoneIcon
                : deviceType === "desktop"
                  ? MonitorIcon
                  : GlobeIcon;

            const signedInAgo = formatDistanceToNow(
              new Date(session.createdAt),
              { addSuffix: true },
            );

            return (
              <Item key={session.id} variant="outline" className="p-4">
                <ItemMedia variant="icon">
                  <DeviceIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    <span>{title}</span>
                    {isCurrent && (
                      <Badge variant="secondary">Current session</Badge>
                    )}
                  </ItemTitle>
                  <ItemDescription>
                    {session.ipAddress ? `${session.ipAddress} · ` : ""}
                    Signed in {signedInAgo}
                  </ItemDescription>
                </ItemContent>
                {!isCurrent && (
                  <ItemActions>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full"
                      disabled={
                        revokingToken === session.token || isRevokingOthers
                      }
                      onClick={() => handleRevokeSession(session.token)}
                    >
                      {revokingToken === session.token && (
                        <Spinner data-icon="inline-start" />
                      )}
                      Revoke
                    </Button>
                  </ItemActions>
                )}
              </Item>
            );
          })}
        </ItemGroup>
      )}
    </section>
  );
}
