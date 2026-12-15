import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useRouter, usePathname } from "expo-router";
import { useUser } from "../../context/UserContext";
import { AppIcon, type AppIconName } from "../AppIcon";

const BREAKPOINT = 880;

function useBreakpoint() {
  const dims = useWindowDimensions();

  const getWidth = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      return window.innerWidth;
    }
    return dims.width;
  };

  const [width, setWidth] = useState(getWidth);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    setWidth(window.innerWidth);
    const handler = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  const currentWidth = Platform.OS === "web" ? width : dims.width;
  return currentWidth >= BREAKPOINT;
}

export function TopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const isWide = useBreakpoint();
  const { user } = useUser();
  const [showMenu, setShowMenu] = useState(false);
  const navLinks =
    user.role === "CLIENT"
      ? [
          { label: "Discover", href: "/home" },
          { label: "My Jobs", href: "/jobs" },
          { label: "Orders", href: "/orders" },
        ]
      : [
          { label: "Discover", href: "/home" },
          { label: "Find Work", href: "/jobs" },
          { label: "My Proposals", href: "/proposals" },
          { label: "Orders", href: "/orders" },
        ];
  const menuItems: { label: string; href: string; icon: AppIconName }[] = [
    { label: "Account Settings", href: "/settings", icon: "settings-outline" },
    ...(user.role === "CLIENT"
      ? [
          {
            label: "My Jobs",
            href: "/jobs",
            icon: "clipboard-outline" as AppIconName,
          },
          {
            label: "Post a Job",
            href: "/jobs/create",
            icon: "add-circle-outline" as AppIconName,
          },
        ]
      : [
          {
            label: "Find Work",
            href: "/jobs",
            icon: "briefcase-outline" as AppIconName,
          },
          {
            label: "My Proposals",
            href: "/proposals",
            icon: "document-text-outline" as AppIconName,
          },
        ]),
  ];

  const navigateTo = (path: string) => {
    setShowMenu(false);
    router.push(path as any);
  };

  const userInitial = user.name ? user.name.trim()[0].toUpperCase() : "M";

  return (
    <View className="bg-white border-b border-border z-50">
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          height: 72,
          paddingHorizontal: isWide ? 24 : 12,
          maxWidth: 1180,
          width: "100%",
          alignSelf: "center",
          gap: isWide ? 28 : 10,
        }}
      >
        <Pressable onPress={() => router.push("/home")} style={styles.logo}>
          <View style={styles.logoMark}>
            <Text style={styles.logoMarkText}>S</Text>
          </View>
          <Text style={styles.logoText}>SkillNest</Text>
        </Pressable>

        <View style={styles.searchWrap}>
          <View style={[styles.searchPill, { maxWidth: isWide ? 420 : 280 }]}>
            <AppIcon name="search-outline" size={15} color="#93A0B4" />
            <Text style={styles.searchText} numberOfLines={1}>
              {isWide ? "Search gigs, talent, or skills…" : "Search…"}
            </Text>
          </View>
        </View>

        {/* Nav links — wide screens only (≥880px) */}
        {isWide && (
          <View style={styles.navLinks}>
            {navLinks.map(({ label, href }) => {
              const isActive =
                pathname === href ||
                (href === "/jobs" && pathname.startsWith("/jobs")) ||
                (href === "/home" && pathname === "/");
              return (
                <Pressable
                  key={href}
                  onPress={() => router.push(href as any)}
                  style={styles.navLink}
                >
                  <Text
                    style={[
                      styles.navLinkText,
                      isActive && styles.navLinkActive,
                    ]}
                  >
                    {label}
                  </Text>
                  {isActive && <View style={styles.navLinkUnderline} />}
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Icons */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: isWide ? 18 : 10,
            flexShrink: 0,
            position: "relative",
          }}
        >
          <Pressable
            className="relative"
            onPress={() => router.push("/notifications")}
          >
            <AppIcon name="notifications-outline" size={20} color="#5B6472" />
          </Pressable>

          {/* Avatar with Dropdown Toggle */}
          <Pressable
            onPress={() => setShowMenu(!showMenu)}
            className="w-[32px] h-[32px] rounded-full bg-navy items-center justify-center cursor-pointer"
          >
            <Text className="text-white text-[12px] font-inter-bold">
              {userInitial}
            </Text>
          </Pressable>

          {/* Account Menu Popover */}
          {showMenu && (
            <View style={styles.menuPopover}>
              <Text style={styles.menuHeader}>
                {user.name || "User"} (
                {user.role === "FREELANCER"
                  ? "Freelancer"
                  : user.role === "CLIENT"
                    ? "Client"
                    : "Member"}
                )
              </Text>

              {menuItems.map((item) => (
                <Pressable
                  key={item.href}
                  style={styles.menuItem}
                  onPress={() => navigateTo(item.href)}
                >
                  <View style={styles.menuItemIcon}>
                    <AppIcon name={item.icon} size={16} color="#5B6472" />
                  </View>
                  <Text style={styles.menuItemText}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 0 },
  logoMark: { width: 32, height: 32, borderRadius: 9, backgroundColor: "#EC1257", alignItems: "center", justifyContent: "center" },
  logoMarkText: { color: "#FFFFFF", fontFamily: "Manrope_800ExtraBold", fontSize: 15 },
  logoText: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 19 },
  searchWrap: { flex: 1, alignItems: "center", minWidth: 0 },
  searchPill: { width: "100%", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F6F7FB", borderRadius: 100, paddingVertical: 10, paddingHorizontal: 16 },
  searchText: { color: "#93A0B4", fontFamily: "Inter_400Regular", fontSize: 13.5, flexShrink: 1 },
  navLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: "auto",
    flexShrink: 0,
  },
  navLink: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: "center",
    position: "relative",
  },
  navLinkText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#5B6472",
  },
  navLinkActive: {
    color: "#10172A",
  },
  navLinkUnderline: {
    position: "absolute",
    bottom: -1,
    left: 8,
    right: 8,
    height: 2,
    borderRadius: 2,
    backgroundColor: "#EC1257",
  },
  menuPopover: {
    position: "absolute",
    top: 42,
    right: 0,
    width: 220,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E7E9F1",
    padding: 10,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    zIndex: 100,
  },
  menuHeader: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: "#93A0B4",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 8,
  },
  menuItemIcon: {
    width: 20,
    alignItems: "center",
  },
  menuItemText: {
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
    color: "#10172A",
  },
  menuDivider: {
    height: 1,
    backgroundColor: "#E7E9F1",
    marginVertical: 6,
  },
});
