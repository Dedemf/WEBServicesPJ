<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/security.php';
require_once __DIR__ . '/../config/news-placement.php';
$db = pdo();
// This connection's temporary table shadows the real table. No portal news changes.
$db->exec("CREATE TEMPORARY TABLE noticias (id VARCHAR(40) PRIMARY KEY, title VARCHAR(160), published_at DATE, status VARCHAR(12), featured TINYINT NOT NULL, updated_by INT)");
$db->exec("CREATE TEMPORARY TABLE auditoria (user_id INT, action VARCHAR(80), entity VARCHAR(80), entity_id INT, details TEXT, ip VARCHAR(80))");
$db->exec("INSERT INTO noticias (id,title,published_at,status,featured) VALUES ('main','Main','2026-01-01','activo',2),('a','A','2026-01-02','activo',1),('b','B','2026-01-03','activo',1),('c','C','2026-01-04','activo',1),('archived','Archived','2026-01-05','archivado',2)");
function expect(bool $value, string $label): void { if (!$value) throw new RuntimeException($label); }
expect(news_position('2') === 2, 'Principal position');
expect(news_position('1') === 1, 'Secondary position');
expect(news_position('0') === 0, 'Outside position');
expect(news_placement_check($db,'new',0) === null, 'Outside does not occupy a slot');
expect(count(news_placement_check($db,'new',2)['destacadas']) === 1, 'One principal maximum');
expect(count(news_placement_check($db,'new',1)['destacadas']) === 3, 'Three secondaries maximum');
expect(news_placement_check($db,'main',2) === null, 'Editing principal excludes itself');
expect(news_placement_check($db,'a',1) === null, 'Editing secondary excludes itself');
expect(news_placement_check($db,'new',2,'main') === null, 'Principal can be replaced');
expect(news_placement_check($db,'new',1,'b') === null, 'Secondary can be replaced');
expect(news_placement_check($db,'new',1,'main') !== null, 'Replacement must match position');
expect(news_placement_check($db,'new',2,'archived') !== null, 'Archived item is not a replacement');
begin_news_placement($db);
replace_news_placement($db,'main',2,1);
$db->exec("INSERT INTO noticias (id,title,published_at,status,featured) VALUES ('new','New','2026-01-06','activo',2)");
expect((int)$db->query("SELECT COUNT(*) FROM noticias WHERE status='activo' AND featured>0")->fetchColumn()===4, 'One plus three after replacement');
$db->rollBack();
expect((int)$db->query("SELECT featured FROM noticias WHERE id='main'")->fetchColumn()===2, 'Rollback preserves old principal');
$db->exec("UPDATE noticias SET featured=0 WHERE id='c'");
expect(news_placement_check($db,'new',1) === null, 'Third secondary slot is available');
echo "15 news placement checks passed using temporary tables; real news unchanged.\n";
