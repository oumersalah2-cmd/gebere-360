"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { farmNavigation } from "@/lib/farm-navigation";
import { useApp } from "@/context/AppContext";
import styles from "./farm-actions.module.css";

export default function FarmActions() {
  const { language } = useApp();
  return (
    <div className={styles.grid}>
      {farmNavigation(language).map(({ id, name, action, actionHref, description, icon: Icon }) => (
        <Link key={id} href={actionHref} className={styles.card} data-category={id}>
          <span className={styles.top}>
            <span><Icon size={20} aria-hidden="true" /> {name}</span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </span>
          <strong>{action}</strong>
          <p>{description}</p>
        </Link>
      ))}
    </div>
  );
}
