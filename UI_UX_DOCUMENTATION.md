# UI and UX Documentation

This document describes the current UI and UX of the Shadcn Admin project as implemented in the codebase. It is based on the React, TanStack Router, Tailwind CSS, Radix UI, shadcn-style primitives, and feature modules under `src/`.

## 1. Product Overview

Shadcn Admin is a responsive admin dashboard interface. Its main experience is a productivity-oriented back office shell with a persistent sidebar, top header actions, global search, table-heavy management pages, settings forms, authentication screens, error states, and sample content modules.

The product tone is practical, quiet, and system-like. It favors compact controls, neutral surfaces, semantic tokens, and predictable navigation over decorative marketing composition.

Primary user goals:

- Review dashboard metrics and charts.
- Manage tasks through filtering, sorting, pagination, creation, import, editing, deletion, and bulk actions.
- Manage users through table filters, invitations, add/edit dialogs, role/status metadata, and destructive confirmations.
- Browse and filter app integrations.
- Use a chat-style inbox layout.
- Configure profile, account, appearance, notification, and display preferences.
- Authenticate through local mock auth or Clerk routes.
- Recover gracefully from not found, unauthorized, forbidden, maintenance, and server error states.

## 2. Frontend Stack

Core UI stack:

- React 19.
- Vite.
- TypeScript.
- TanStack Router for file-based routing and route search state.
- TanStack Query for data and error handling.
- TanStack Table for tasks and users tables.
- Tailwind CSS v4 with CSS variables and `@theme inline`.
- Radix UI primitives for dialogs, dropdowns, selects, popovers, radio groups, checkboxes, switches, tabs, sheets, tooltips, avatars, separators, scroll areas, and sidebar behavior.
- shadcn-style component wrappers in `src/components/ui/`.
- Lucide React for most interface icons.
- Radix Icons for several table and utility controls.
- Recharts for dashboard charts.
- Sonner for toast feedback.
- Zod and React Hook Form for form validation and field state.
- Zustand for auth state.

Important files:

- `src/main.tsx`: global providers, router setup, query error handling.
- `src/routes/__root.tsx`: navigation progress, global outlet, toaster, devtools, root error and not-found components.
- `src/styles/index.css`: Tailwind imports, base behavior, scrollbar styling, global focus outline setup, mobile input zoom protection, utility classes, collapsible animations.
- `src/styles/theme.css`: color, radius, chart, sidebar, and font tokens.
- `src/components/ui/`: reusable UI primitives.
- `src/components/layout/`: authenticated app shell.
- `src/features/`: page-level product experiences.

## 3. Visual Design System

### 3.1 Color Model

The project uses semantic CSS variables defined in `src/styles/theme.css`, then exposed to Tailwind through `@theme inline`.

Light theme tokens:

- `--background`: white surface.
- `--foreground`: dark blue-gray foreground.
- `--card`: white card surface.
- `--popover`: white floating surface.
- `--primary`: dark blue-gray action color.
- `--secondary`, `--muted`, `--accent`: very light blue-gray support surfaces.
- `--destructive`: red destructive color.
- `--border`, `--input`, `--ring`: neutral blue-gray lines and focus color.
- `--chart-1` through `--chart-5`: chart palette values.

Dark theme tokens:

- `--background`: dark blue-gray.
- `--foreground`: near-white.
- `--card`: slightly elevated dark surface.
- `--popover`: dark floating surface.
- `--primary`: light foreground used as the main action fill.
- `--secondary`, `--muted`, `--accent`: dark supporting surfaces.
- `--destructive`: lighter red for dark surfaces.
- `--border` and `--input`: alpha white values.

Sidebar tokens mirror the core semantic tokens:

- `--sidebar`
- `--sidebar-foreground`
- `--sidebar-primary`
- `--sidebar-primary-foreground`
- `--sidebar-accent`
- `--sidebar-accent-foreground`
- `--sidebar-border`
- `--sidebar-ring`

UX implication:

- The system is token-driven, so most components adapt automatically between light and dark modes.
- A few local hardcoded colors remain, especially in charts and integration cards. These should be treated as exceptions when extending the design system.

### 3.2 Typography

Available font classes are configured in `src/config/fonts.ts`:

- `inter`
- `manrope`
- `system`

The font provider persists the chosen font in a cookie named `font` and applies a `font-*` class to the document element.

Default visual hierarchy:

- Page titles use `text-2xl font-bold tracking-tight`, with settings using `md:text-3xl`.
- Card titles use `font-semibold` and compact line-height.
- Body text generally uses `text-sm`.
- Supporting copy uses `text-muted-foreground`.
- Table metadata and badges use `text-xs` or `text-sm`.
- Numeric table and chart support uses tabular styling where needed, for example bulk counts and simple bar list values.

### 3.3 Shape, Radius, Borders, and Elevation

Base radius:

- `--radius: 0.625rem`.

Derived Tailwind radius tokens:

- `--radius-sm`: base minus 4px.
- `--radius-md`: base minus 2px.
- `--radius-lg`: base.
- `--radius-xl`: base plus 4px.

Common component shapes:

- Buttons and inputs use `rounded-md`.
- Cards use `rounded-xl`.
- Badges use `rounded-md`; some count badges use `rounded-full` or `rounded-lg`.
- Sidebar, dropdown, and dialog surfaces use rounded corners consistent with shadcn defaults.

Elevation:

- Cards use subtle `shadow-sm`.
- Buttons use `shadow-xs`.
- Fixed headers gain a shadow after scrolling.
- Bulk action toolbar uses stronger `shadow-xl` plus a blurred background.
- Chat panels and message bubbles use shadow to separate layered surfaces.

### 3.4 Iconography

Icon families:

- Lucide React is the main UI icon family.
- Radix Icons appear in data table controls.
- Custom brand icons are used in app integrations and social auth buttons.
- Custom SVG preview icons are used in the config drawer.

Icon UX rules already present:

- Most icon buttons include `sr-only` text, `aria-label`, `title`, or tooltip support.
- Navigation uses icon plus label when expanded.
- Collapsed sidebar items rely on tooltip behavior.
- Brand icons are visually separated from utility icons.

## 4. Global App Shell

### 4.1 Provider Order

The root render tree in `src/main.tsx` is:

1. `QueryClientProvider`
2. `ThemeProvider`
3. `FontProvider`
4. `DirectionProvider`
5. `RouterProvider`

This order means route rendering receives theme, font, direction, and query context.

### 4.2 Authenticated Layout

The authenticated layout is implemented in `src/components/layout/authenticated-layout.tsx`.

Main shell pieces:

- `SearchProvider` wraps authenticated pages.
- `LayoutProvider` stores sidebar variant and collapsible behavior.
- `SidebarProvider` stores sidebar open state and reads `sidebar_state` from cookies.
- `SkipToMain` provides keyboard skip navigation.
- `AppSidebar` renders persistent navigation.
- `SidebarInset` holds page content and enables container queries through `@container/content`.

Layout behavior:

- Uses `h-svh` for fixed layouts to avoid mobile viewport overflow problems.
- Adjusts fixed inset layouts with `calc(100svh - spacing)` when the sidebar variant is inset.
- Supports full, inset, floating, icon-collapsed, and offcanvas-like sidebar configurations.

### 4.3 Header

The header is implemented in `src/components/layout/header.tsx`.

Behavior:

- Height is fixed at `h-16`.
- Can be sticky with the `fixed` prop.
- Watches document scroll and adds shadow plus translucent blurred background after the user scrolls more than 10px.
- Always includes a sidebar trigger and vertical separator before page-specific children.

Common header actions:

- Global search button.
- Theme switch.
- Config drawer.
- Profile dropdown.
- Optional top navigation links on the dashboard.

### 4.4 Main Content

The main layout component is `src/components/layout/main.tsx`.

Behavior:

- Uses `px-4 py-6`.
- Uses container query max-width behavior when not fluid.
- Defaults to `max-w-7xl` at large content widths.
- Fixed mode uses flex growth and hidden overflow, allowing inner regions to manage scrolling.

## 5. Navigation UX

### 5.1 Sidebar Navigation

Sidebar data lives in `src/components/layout/data/sidebar-data.ts`.

Navigation groups:

- General: Dashboard, Tasks, Apps, Chats, Users, Clerk pages.
- Pages: Auth pages and error pages.
- Other: Settings and Help Center.

Sidebar interaction patterns:

- Active states are calculated with exact URL matching, query-stripped matching, child matching, and main nav section matching.
- Items with children render as collapsibles in expanded sidebar mode.
- Items with children render as dropdown menus when sidebar is collapsed on desktop.
- Mobile link selection closes the mobile sidebar.
- Badges appear on items such as Chats.
- Collapsible chevrons rotate, with RTL-aware transform behavior.

### 5.2 Team Switcher

The top sidebar area uses `TeamSwitcher`.

UX behavior:

- Displays active team name, plan, and logo.
- Opens a dropdown with selectable teams.
- Includes keyboard shortcut labels.
- Includes an "Add team" command-like item.
- Adapts dropdown side based on mobile vs desktop.

### 5.3 User Menu

The footer sidebar area uses `NavUser`.

Menu contents:

- User avatar, name, and email.
- Upgrade to Pro.
- Account.
- Billing.
- Notifications.
- Sign out.

UX behavior:

- Sign out opens a confirmation dialog instead of immediately logging out.
- Destructive sign-out action is visually marked as destructive.
- Dropdown side changes for mobile.

### 5.4 Top Navigation

`TopNav` is used on the dashboard.

Desktop behavior:

- Links are horizontal on large screens.
- Active links use normal text color; inactive links use muted foreground.
- Disabled links are passed through the router link disabled prop.

Mobile behavior:

- Links collapse into a menu button.
- Menu uses a dropdown list.

## 6. Global Search and Command Menu

The search trigger is `src/components/search.tsx`.

Trigger behavior:

- Styled as an outline button with muted background.
- Full width on small screens, fixed widths on larger screens.
- Uses a search icon, placeholder text, and visible `Cmd+K` hint on supported widths.
- Has `aria-keyshortcuts="Meta+K Control+K"`.

The command dialog is `src/components/command-menu.tsx`.

Command menu behavior:

- Uses `CommandDialog` and `cmdk` primitives.
- Searches navigation groups from `sidebarData`.
- Shows nested nav items as parent, chevron, child.
- Includes theme commands for light, dark, and system.
- Uses a hover scroll area with fixed height.
- Closes the menu before executing navigation or theme updates.

## 7. Theme, Direction, Font, and Layout Personalization

### 7.1 Theme Switch

`ThemeSwitch` offers light, dark, and system choices.

UX behavior:

- Uses an icon-only ghost button with sun/moon transition.
- Dropdown menu shows the current choice with a check icon.
- Updates `meta[name="theme-color"]` to improve browser UI matching.
- Persists theme in `vite-ui-theme` cookie for one year.

### 7.2 Config Drawer

`ConfigDrawer` is a sheet opened from the header settings icon.

Configuration sections:

- Theme: system, light, dark.
- Sidebar: inset, floating, sidebar.
- Layout: default, compact icon-only, full layout.
- Direction: left-to-right, right-to-left.

UX behavior:

- Uses visual radio previews instead of plain radio text.
- Checked state is shown with ring, shadow, and a check mark.
- Section-level reset buttons appear only when that section differs from default.
- Global reset restores sidebar open state, direction, theme, and layout.
- Sidebar and layout options are hidden on mobile because they are desktop shell concepts.
- Radio items include aria labels and descriptions.

### 7.3 Direction Support

`DirectionProvider` persists `ltr` or `rtl` in the `dir` cookie and writes the `dir` attribute to `document.documentElement`.

UX behavior:

- Radix DirectionProvider wraps the app.
- Several components use logical CSS properties such as `ms`, `me`, `inset-s`, and `inset-e`.
- Sidebar, sheet, select, dropdown, table, calendar, dialog, and switch components have RTL-specific updates according to the README.

### 7.4 Font Support

`FontProvider` persists the selected font and applies a root class.

UX behavior:

- Font choice is available from Settings > Appearance.
- Adding fonts requires updating `fonts.ts`, `index.html`, and `theme.css`.

## 8. Page Experiences

### 8.1 Dashboard

Implemented in `src/features/dashboard/index.tsx`.

Main UI:

- Header with top nav, search, theme, config, and profile controls.
- Page title row with Download button.
- Vertical tabs for Overview and Analytics, with Reports and Notifications disabled.
- KPI card grid.
- Overview bar chart.
- Recent Sales list.
- Analytics tab with area chart, KPI cards, and simple horizontal bar lists.

Responsive behavior:

- KPI cards move from one column to two columns to four columns.
- Dashboard content uses `lg:grid-cols-7` for chart/list split.
- Tabs list is horizontally scrollable on narrow screens.

UX notes:

- The dashboard is scan-first: cards expose primary metric, secondary trend, and small icon.
- Disabled tabs communicate future or unavailable sections without removing them.
- Charts are visually simple and use token-like colors where possible.
- Chart data is randomized at module load, so values can change between reloads and are not analytics-stable.

### 8.2 Tasks

Implemented in `src/features/tasks/`.

Main UI:

- Fixed header with global actions.
- Title and supporting description.
- Primary buttons: Import and Create.
- Table with search, faceted filters, sorting controls, pagination, column view options, row selection, row actions, and bulk actions.
- Create/update task sheet.
- Import task dialog.
- Single and multi-delete confirmations.

Table UX:

- Global filter searches task ID and title.
- URL state stores page, page size, global filter, status filters, and priority filters.
- Faceted filters show selected option badges and counts.
- Selection checkboxes have aria labels.
- Empty state says "No results."
- Pagination includes page size, current page text, first/previous/number/next/last controls, with some controls hidden at smaller content widths.
- Bulk actions appear as a floating toolbar only after selection.

Bulk action UX:

- Actions include status update, priority update, export, and delete.
- Icon buttons have tooltips, titles, aria labels, and screen-reader text.
- Selection changes are announced through an aria-live region.
- Toolbar supports arrow-key movement, Home, End, and Escape to clear selection.
- Destructive delete opens a confirmation dialog.
- Async actions use toast promises with loading and success feedback.

Task drawer UX:

- Uses a sheet for create/update.
- Validates title, status, label, and priority with Zod.
- Uses visible labels, form messages, select dropdowns, and radio groups.
- Footer separates Close and Save changes actions.

### 8.3 Users

Implemented in `src/features/users/`.

Main UI:

- Fixed header with global actions.
- Title and supporting description.
- Primary buttons: Invite User and Add User.
- Table with username search, status filter, role filter, sorting, pagination, column view options, row selection, row actions, and bulk actions.
- Add/edit user dialog.
- Invite user dialog.
- Delete and multi-delete confirmations.

Table UX:

- URL state stores page, page size, username filter, status filters, and role filters.
- Username and selection columns become sticky on smaller screens.
- Rows and cells use hover and selected background states.
- User status is represented with outlined badges.
- Roles include icons plus text.
- Long usernames and names use `LongText` to avoid table breakage.

User dialog UX:

- Add/edit user dialog uses a scrollable inner area.
- Labels are aligned in a two-column form layout.
- Password can be left empty in edit mode.
- Password validation checks required state, minimum length, lowercase, number, and confirmation match.
- Confirm password is disabled until the password field has been touched.

Invite dialog UX:

- Simple dialog with email, role, and optional description.
- Submit button includes a Send icon.
- Cancel uses `DialogClose`.

### 8.4 Apps

Implemented in `src/features/apps/`.

Main UI:

- Header with global actions.
- Title and description.
- Filter input.
- Type select: all, connected, not connected.
- Sort select: ascending or descending.
- Responsive integration card grid.

Card UX:

- Each app card shows a brand icon tile, connection button, name, and two-line description.
- Connected apps use blue-tinted button styling.
- Cards add hover shadow.
- Grid scroll area uses `faded-bottom` and hidden scrollbar utility.

State behavior:

- Filter, type, and sort values sync to route search params.
- Filtering is local and case-insensitive.

### 8.5 Chats

Implemented in `src/features/chats/`.

Main UI:

- Header with global actions.
- Two-pane inbox layout.
- Left pane: inbox heading, new chat button, local chat search, conversation list.
- Right pane: selected conversation detail, message history, action icons, composer.
- Empty state when no conversation is selected.
- New message dialog with multi-select recipients.

Responsive behavior:

- On small screens, the chat detail view moves in as an absolute full-screen panel.
- Back button returns to the conversation list.
- Video and phone actions are hidden on very small screens.
- Send action appears as a full text button on mobile and as an icon button on larger screens.

Conversation UX:

- Messages are grouped by date.
- Sent messages align right and use primary styling.
- Received messages align left and use muted styling.
- Message timestamps are embedded in bubbles.
- The conversation scroll uses reversed flex direction to keep recent messages accessible.

New chat UX:

- Dialog uses command search to find people.
- Selected people become removable badges.
- Chat button is disabled until at least one recipient is selected.

### 8.6 Settings

Implemented in `src/features/settings/`.

Main layout:

- Header with global actions.
- Settings title and description.
- Separator.
- Local settings navigation.
- Outlet content area.

Local navigation:

- Desktop/tablet uses horizontal scroll navigation at medium widths and vertical side navigation at large widths.
- Mobile uses a select dropdown.
- Active item uses muted background.
- Items include icons and labels.

Content section pattern:

- Each page uses title, description, separator, and scrollable form area.
- Form content is constrained to `lg:max-w-xl`.
- Bottom fade suggests additional scrollable content.

Settings pages:

- Profile: username, email select, bio, dynamic URL fields.
- Account: name, date of birth picker, language combobox.
- Appearance: font select, light/dark visual radio previews.
- Notifications: radio notification type, email switch cards, mobile checkbox.
- Display: sidebar item checkboxes with minimum one selected.

Form UX:

- Forms use React Hook Form and Zod validation.
- Labels are visible.
- Descriptions explain consequences.
- Errors are rendered near fields.
- Submit actions use direct buttons with clear verbs.

### 8.7 Authentication

Implemented in `src/features/auth/`.

Auth layouts:

- Standard centered card layout with logo and product name.
- Two-column sign-in variant with dashboard preview image hidden below large screens.

Sign-in UX:

- Email and password fields.
- Forgot password link positioned near password label.
- Loading state with spinner.
- Success toast and redirect to requested path or dashboard.
- Social auth buttons for GitHub and Facebook.
- Terms and privacy footer copy.

Sign-up UX:

- Email, password, and confirm password.
- Password match validation.
- Loading state and account-created toast.
- Social auth buttons.

Other auth pages:

- Forgot password and OTP screens follow the same compact form language.
- Clerk routes are available separately under `/clerk`.

### 8.8 Error States

Error pages exist under `src/features/errors/` and `src/routes/(errors)/`.

Patterns:

- Full-height centered layout.
- Large status code when not minimal.
- Human-readable message.
- Muted explanatory copy.
- Go Back and Back to Home actions.

Root route behavior:

- Not found uses `NotFoundError`.
- Root error uses `GeneralError`.
- Server query errors can toast and navigate to `/500` in production.

## 9. Component Patterns

### 9.1 Buttons

Button variants:

- `default`
- `destructive`
- `outline`
- `secondary`
- `ghost`
- `link`

Button sizes:

- `default`: height 9, horizontal padding 4.
- `sm`: height 8.
- `lg`: height 10.
- `icon`: square size 9.

Behavior:

- Inline-flex center alignment.
- Gap between icon and text.
- Disabled pointer blocking and opacity.
- Strong focus-visible ring.
- SVG sizing normalized unless a size class is provided.

### 9.2 Inputs and Password Inputs

Input behavior:

- Height 9.
- Full width.
- Border and shadow.
- Placeholder muted.
- Focus-visible border and ring.
- Invalid state border and ring.
- Mobile inputs are forced to 16px below 768px to prevent iOS focus zoom.

Password input behavior:

- Wraps input with show/hide icon button.
- Toggle has screen-reader label.
- Toggle is disabled when input is disabled.

### 9.3 Cards

Card behavior:

- Flex column.
- Gap 6.
- Rounded-xl border.
- Card background and foreground tokens.
- Shadow-sm.
- Header, content, footer slots with consistent horizontal padding.

Usage:

- Dashboard KPI cards.
- Dashboard chart panels.
- Auth sign-in card.
- Error and empty states use non-card centered layouts.

### 9.4 Badges

Badge variants:

- `default`
- `secondary`
- `destructive`
- `outline`

Usage:

- Navigation counts.
- Table labels and statuses.
- Faceted filter selections.
- Bulk selection count.
- New chat recipients.

### 9.5 Dialogs, Sheets, Dropdowns, Popovers

Dialog usage:

- User add/edit.
- User invite.
- New chat.
- Confirm dialogs.
- Command menu.

Sheet usage:

- Config drawer.
- Task create/update drawer.

Dropdown usage:

- Theme switch.
- Profile menu.
- Team switcher.
- Collapsed sidebar groups.
- Table column sorting.
- Table view options.
- Bulk action option menus.

Popover usage:

- Faceted filters.
- Language combobox.
- Date picker support.

UX rule:

- Larger, workflow-like editing is often a sheet or dialog.
- Compact command choices are dropdowns or popovers.
- Destructive choices are confirmed.

## 10. Data Table UX

Shared data table pieces live in `src/components/data-table/`.

Capabilities:

- Search input.
- Faceted filters with counts.
- Column sorting menus.
- Column visibility menu.
- Pagination.
- Bulk action toolbar.
- Empty state.
- Row selection.

URL state:

- `useTableUrlState` connects table pagination and filters to route search params.
- Tasks and users preserve important table state in the URL.

Mobile behavior:

- Toolbar stacks in column-reverse order on small screens.
- Tables can overflow horizontally where needed.
- Users table makes key columns sticky on mobile.
- Pagination hides first/last controls at smaller content widths.
- Extra bottom margin appears when the floating bulk toolbar is present.

Accessibility behavior:

- Selection checkboxes have labels.
- Bulk toolbar is a `role="toolbar"`.
- Bulk toolbar announces selection changes with `aria-live`.
- Icon-only bulk actions have labels and tooltips.
- Pagination buttons have screen-reader labels.

## 11. Motion and Feedback

Motion patterns:

- Collapsible sections animate open and closed over 300ms.
- Sidebar chevrons rotate over 200ms.
- Theme icon transition animates scale and rotation.
- Bulk toolbar enters with a delayed 300ms transition and hover scale.
- Loading spinner appears in auth submit buttons.
- Route navigation progress uses a 2px loading bar.

Feedback patterns:

- Sonner toasts are global and default to 5000ms.
- Async mock actions use `toast.promise`.
- Query errors trigger toasts for session expiration, content not modified, and internal server errors.
- Form errors render inline near fields.
- Empty data states appear in tables and chats.

Reduced motion:

- The codebase does not currently define explicit `prefers-reduced-motion` alternatives for custom animations.

## 12. Responsive Design

Responsive techniques:

- Tailwind breakpoints: `sm`, `md`, `lg`, `xl`, `2xl`.
- Container queries through `@container/content`.
- `svh` and `h-svh` for mobile viewport correctness.
- Horizontal scrolling for tabs and settings nav.
- Mobile select fallback for settings navigation.
- Mobile sidebar overlay behavior through the sidebar provider.
- Mobile chat detail overlay with back button.
- Responsive dashboard grids.
- Responsive table pagination.
- Fixed headers on table-heavy pages.

Notable width decisions:

- Main content defaults to `max-w-7xl` at large content widths.
- Search trigger grows from full width to fixed widths.
- Apps grid moves to two columns at `md` and three columns at `lg`.
- Dashboard KPI cards move to two columns at `sm` and four at `lg`.
- Chat left rail moves from full width on mobile to fixed rail widths on larger screens.

## 13. Accessibility Posture

Strong points:

- Skip-to-main link exists in authenticated layout.
- Focus-visible rings are defined globally and in primitives.
- Icon buttons often include `sr-only` labels or `aria-label`.
- Forms use visible labels and inline messages.
- Destructive actions are confirmed.
- Bulk action toolbar uses live announcements and keyboard navigation.
- Direction provider supports RTL.
- Inputs avoid mobile focus zoom.
- Disabled states use semantic disabled attributes and visible opacity changes.
- Dialogs, dropdowns, sheets, popovers, selects, and tabs inherit Radix accessibility behavior.

Gaps to watch:

- Some icon-only buttons in chat and app controls do not expose explicit `aria-label` text.
- Chart components do not include textual summaries, legends, or keyboard-accessible data alternatives.
- Hardcoded chart axis colors may not fully align with theme contrast.
- Custom animations do not check `prefers-reduced-motion`.
- Some button icon order uses text before icon, while other places use icon before text; this is acceptable but should remain intentional.
- Some table empty states are minimal and could include recovery actions.
- Some app card connected state is conveyed partly by blue styling; the text helps, but future status variants should not rely on color alone.

## 14. State and Persistence

Persisted preferences:

- Theme: `vite-ui-theme`, one year.
- Direction: `dir`, one year.
- Font: `font`, one year.
- Layout collapsible mode: `layout_collapsible`, seven days.
- Layout variant: `layout_variant`, seven days.
- Sidebar open state: `sidebar_state`, controlled by sidebar component behavior.

Route search state:

- Tasks table stores pagination, global filter, status filter, and priority filter.
- Users table stores pagination, username filter, status filter, and role filter.
- Apps page stores text filter, app connection type, and sort direction.
- Sign-in can receive a redirect target.

Local component state:

- Chat selected conversation and mobile detail state.
- New chat selected users.
- Current team in team switcher.
- Table row selection, sorting, and column visibility.
- Dialog and drawer open states.

## 15. Content and Microcopy

Tone:

- Clear, concise, admin-product language.
- Most headings are direct nouns: Dashboard, Tasks, User List, App Integrations, Inbox, Settings.
- Supporting descriptions explain the immediate page purpose.
- Form descriptions explain how data will be used.

Action labels:

- Primary creation actions use "Create", "Add User", "Invite User", "Save changes", "Update profile".
- Secondary actions use "Import", "Cancel", "Close", "Reset".
- Navigation recovery uses "Go Back" and "Back to Home".

Toast copy:

- Auth: "Signing in...", "Welcome back...".
- Bulk actions: "Updating status...", "Updating priority...", "Exporting tasks...".
- Query errors: "Session expired!", "Internal Server Error!".

## 16. UX Strengths

- The app has a coherent admin information architecture with persistent sidebar navigation.
- Theme, direction, layout, and font personalization are available and persisted.
- Table UX is unusually complete for a dashboard template: URL state, faceted filters, pagination, sorting, visibility, selection, and bulk actions are all present.
- The bulk action toolbar is thoughtfully accessible and keyboard operable.
- Settings pages use consistent section patterns and validation.
- Auth flows include loading feedback, validation, redirect support, and social auth affordances.
- Responsive behavior is considered across dashboard grids, settings nav, tables, apps grid, and chat.
- RTL support is treated as a first-class concern in many primitives.

## 17. UX Risks and Improvement Opportunities

Priority 1:

- Add accessible chart summaries and legends. Dashboard charts should expose what the chart means for screen readers and should not depend only on color.
- Add explicit labels to remaining icon-only buttons, especially chat actions such as new message, video, phone, more, attach, image, plus, and send icon-only controls.
- Add reduced-motion handling for custom animations, especially collapsible content, theme icon motion, and bulk toolbar scale transitions.

Priority 2:

- Replace hardcoded chart axis color `#888888` with semantic tokens that are tested in light and dark themes.
- Avoid randomized chart values if the dashboard is meant to support stable visual QA or user trust.
- Improve table empty states with context-specific recovery actions, for example "Clear filters" or "Create task".
- Make app integration connection state more semantic with status badges or switch-like controls if the actions become real.

Priority 3:

- Normalize icon placement in text buttons if strict consistency is desired.
- Consider adding loading or skeleton states to table and card regions once real data fetching is introduced.
- Add breadcrumb support if deeper nested routes are added beyond current settings subnavigation.
- Consider preserving chat selection in the URL if conversations become deep-linkable.

## 18. Maintenance Guidelines

When adding new screens:

- Use `Header` and `Main` for authenticated pages.
- Keep page title and description patterns consistent.
- Use semantic color tokens instead of raw colors.
- Prefer existing `components/ui` primitives before adding new control styles.
- Add route search state for filterable, pageable, or sortable pages.
- Keep destructive actions behind `ConfirmDialog`.
- Use `toast.promise` or equivalent feedback for async user actions.
- Include visible labels, inline validation, and recovery copy in forms.
- Ensure icon-only buttons have `aria-label` or `sr-only` text.
- Check small mobile width, desktop width, dark mode, and RTL direction.

When adding new components:

- Follow the existing button, input, card, badge, dialog, sheet, dropdown, and popover patterns.
- Use Lucide icons for utility actions unless a brand icon is required.
- Keep touch targets at least 44px where possible.
- Avoid hardcoded color values unless a brand asset requires them.
- Prefer logical properties (`ms`, `me`, `inset-s`, `inset-e`) for RTL compatibility.
- Add tests for reusable behavior if the component handles state, accessibility, or validation.

## 19. Route Inventory

Public auth routes:

- `/sign-in`
- `/sign-in-2`
- `/sign-up`
- `/forgot-password`
- `/otp`

Authenticated routes:

- `/`
- `/tasks`
- `/apps`
- `/chats`
- `/users`
- `/settings`
- `/settings/account`
- `/settings/appearance`
- `/settings/notifications`
- `/settings/display`
- `/help-center`
- `/_authenticated/errors/$error`

Error routes:

- `/401`
- `/403`
- `/404`
- `/500`
- `/503`

Clerk routes:

- `/clerk/sign-in`
- `/clerk/sign-up`
- `/clerk/user-management`

## 20. Design Summary

The current UI is a polished, neutral, shadcn-inspired admin dashboard. Its strongest UX areas are navigation structure, table workflows, personalization, responsive behavior, and form consistency. The main areas that need care before production use are chart accessibility, full icon-button labeling, reduced-motion support, and replacing demo-only randomized data with stable real data.

