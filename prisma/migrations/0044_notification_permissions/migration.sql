-- Existing production databases are upgraded with migrations, not the demo seed.
-- Add the notification administration permissions required by the broadcasts UI.
INSERT IGNORE INTO `Permission` (`id`, `name`) VALUES
  (UUID(), 'notification:broadcast:create'),
  (UUID(), 'notification:broadcast:send'),
  (UUID(), 'notification:template:manage');

-- Preserve custom roles. Only the existing built-in Church Administrator role
-- receives the new permissions automatically.
INSERT IGNORE INTO `RolePermission` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `Role` r
JOIN `Permission` p ON p.`name` IN (
  'notification:broadcast:create',
  'notification:broadcast:send',
  'notification:template:manage'
)
WHERE r.`name` = 'Church Administrator';
