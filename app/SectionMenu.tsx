"use client";
import Icon from "./Icon";
import styles from "./SiteHeader.module.css";

export default function SectionMenu({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        popoverTarget="sections"
        aria-label="Sections"
      >
        <Icon path="M3 5h18M3 12h18M3 19h18" />
        <span>Sections</span>
      </button>
      <nav
        id="sections"
        aria-label="Page sections"
        popover="auto"
        className={styles.menu}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a"))
            event.currentTarget.hidePopover();
        }}
      >
        {children}
      </nav>
    </>
  );
}
