"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useAccountContext } from "./AccountContext";
import * as client from "./client";

export default function Session({
  children,
}: {
  children: ReactNode;
}) {
  const [pending, setPending] = useState(true);
  const { setCurrentUser } = useAccountContext();

  const fetchProfile = async () => {
    try {
      const currentUser = await client.profile();
      setCurrentUser(currentUser);
    } catch {
      setCurrentUser(null);
    } finally {
      setPending(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [setCurrentUser]);

  if (pending) {
    return null;
  }
  return children;
}
