-- ============================================================
-- CinemaOS Native — Last Fare demo seed (0002).
-- Run once on an empty DB by the `db_seed` command. Idempotent via the
-- guard in db::seed_if_empty (checks projects count). Mirrors the browser
-- harness seed so native + preview show identical data.
-- ============================================================

-- ---------- project ----------
INSERT INTO projects (id,title,episode,format,res_w,res_h,fps,target_min,target_max,
  phase,deadline,style,logline,budget_credits,archived,created_at,updated_at)
VALUES ('last_fare_ep1','Last Fare','Episode 1','9:16',1080,1920,24,75,90,
  'Production','2026-06-18',
  'Realistic cinematic thriller — rainy night, empty parking lot, car interior, warehouse district. Low-key lighting, dashboard glow. No graphic gore, no real logos.',
  'On a rain-soaked last shift, a rideshare driver picks up a fare who steers her into the warehouse district — and a duffel she was told not to open.',
  1000,0,'2026-06-02','2026-06-11');

-- ---------- act / sequence (single act for the episode) ----------
INSERT INTO acts (id,project_id,n,title,purpose,ord)
VALUES ('act1','last_fare_ep1',1,'Episode 1','Hook to cliffhanger in one night',0);
INSERT INTO sequences (id,act_id,project_id,n,title,ord)
VALUES ('seq1','act1','last_fare_ep1',1,'The Last Fare',0);

-- ---------- locations ----------
INSERT INTO locations (id,project_id,name,lighting,weather,props,ambience,img_prompt,rules) VALUES
('loc_lot','last_fare_ep1','Empty Parking Lot','Single sodium lamp, deep shadow','Steady rain, low fog','Lone car, puddles','Rain on roof, distant traffic','Empty lot at night, one sodium lamp, heavy rain, wet reflective asphalt, cinematic, photoreal','Same lamp position; rain consistent.'),
('loc_car','last_fare_ep1','Car Interior','Dashboard glow, passing streetlights','Rain on glass, wipers','Phone mount, mirror charm','Wiper rhythm, tyre hiss','Interior of a sedan at night, dashboard glow on faces, rain on windshield, photoreal','Charm on mirror every car shot.'),
('loc_ware','last_fare_ep1','Warehouse District','Cold blue-grey, orange work lamp','Drizzle, steam from grates','Roller doors, pallets','Dripping, metal creak','Deserted warehouse loading bay at night, cold blue-grey light, one orange work lamp, photoreal','Orange lamp camera-left; keep geography.');

-- ---------- characters ----------
INSERT INTO characters (id,project_id,name,role,face,hair,build,wardrobe,arc,ref_prompt,rules,approved) VALUES
('ch_mara','last_fare_ep1','Mara Okafor','Driver','Late 30s, warm eyes, scar above left brow','Black coils pulled back','Average','Olive field jacket','Composed → cornered resolve','Cinematic portrait of a late-30s Black woman driver, olive jacket, dashboard glow, rainy night, photoreal','Keep scar; same olive jacket.',1),
('ch_dorne','last_fare_ep1','The Fare (Dorne)','Passenger','50s, pale, sharp jaw','Steel-grey, wet','Tall, still','Charcoal overcoat, gloves, duffel','Polite → controlling → threat','Cinematic portrait of a still 50s man in a charcoal overcoat, back seat at night, low-key, photoreal','Always gloved; face half in shadow.',1);

-- ---------- scenes ----------
INSERT INTO scenes (id,sequence_id,project_id,n,title,dur,purpose,beat,status,notes,ord) VALUES
('sc1','seq1','last_fare_ep1',1,'Cold Open — The Lot',11,'Establish Mara, the rain, one ride left','Hook','ready','Open on stillness; the ping breaks it.',0),
('sc2','seq1','last_fare_ep1',2,'The Pickup',12,'Dorne enters, gives an odd address','Inciting','ready','Keep his face half-shadowed.',1),
('sc3','seq1','last_fare_ep1',3,'The Drive',14,'Tense small talk, Mara reads him','Rising','ready','Streetlights rake the cut.',2),
('sc4','seq1','last_fare_ep1',4,'Wrong Turn',12,'Route diverts to the warehouse district','Escalation','planning','Phone warning buzz lands here.',3),
('sc5','seq1','last_fare_ep1',5,'The Warehouse',13,'Arrival; he leaves the duffel','Escalation','planning','Geography must match bible.',4),
('sc6','seq1','last_fare_ep1',6,'The Choice',12,'Mara opens the duffel','Climax','planning','Reveal is sound, not gore.',5),
('sc7','seq1','last_fare_ep1',7,'Cliffhanger',9,'Headlights behind her; cut to black','Cliffhanger','planning','Black screen ending + title card.',6);

-- ---------- shots (12: scenes 1-3 fully shot, 4-7 planned heads) ----------
INSERT INTO shots (id,scene_id,project_id,code,idx,t,dur,characters,location,action,framing,camera,lighting,dialogue,sound,route,status,clip_id,rating,regen_count,cost_credits,notes) VALUES
('shot_1','sc1','last_fare_ep1','S1-01',0,0,4,'["ch_mara"]','loc_lot','Wide: lone car under a single lamp, rain sheeting','Static wide','slow push-in','Sodium key','','Rain on metal','veo','approved',NULL,5,0,18,'Hero establisher.'),
('shot_2','sc1','last_fare_ep1','S1-02',1,4,4,'["ch_mara"]','loc_car','Mara waits; phone app glows ''1 ride left''','Slow dolly','dolly','Dashboard glow','','Ping cuts silence','veo','approved',NULL,4,1,18,''),
('shot_3','sc1','last_fare_ep1','S1-03',2,8,3,'["ch_mara"]','loc_car','Her eyes open; she taps Accept','Tight CU','static','Phone uplight','Mara: One more.','Tap, wiper start','veo','generated',NULL,0,0,18,'Variant B pending review.'),
('shot_4','sc2','last_fare_ep1','S2-01',3,11,4,'["ch_dorne"]','loc_lot','A tall figure crosses the lot, duffel in hand','Handheld follow','handheld','Backlit silhouette','','Footsteps in water','veo','approved',NULL,4,0,18,''),
('shot_5','sc2','last_fare_ep1','S2-02',4,15,4,'["ch_mara","ch_dorne"]','loc_car','Dorne slides into the back seat','Static two-shot','static','Door light → dash','Dorne: Pier 9. The old loading row.','Door thunk','veo','generated',NULL,0,1,18,''),
('shot_6','sc2','last_fare_ep1','S2-03',5,19,4,'["ch_mara"]','loc_car','Mara glances in the mirror, types the address','CU rearview','static','Dash glow','Mara: That''s... past the depot.','Soft engine','veo','queued',NULL,0,0,0,'Queued for i2v.'),
('shot_7','sc3','last_fare_ep1','S3-01',6,23,4,'["ch_mara","ch_dorne"]','loc_car','Driving; streetlights rake both faces','Lock-off two shot','static','Streetlight bands','Dorne: You work late often?','Tyre hiss','veo','approved',NULL,5,0,18,''),
('shot_8','sc3','last_fare_ep1','S3-02',7,27,3,'["ch_dorne"]','loc_car','Dorne watches the city, gloved hands on the duffel','CU profile','rack focus','Cold window light','','Rain, low drone','image','approved',NULL,5,0,2,'Continuity reference.'),
('shot_9','sc3','last_fare_ep1','S3-03',8,30,4,'["ch_mara"]','loc_car','Mara studies him in the mirror; jaw tightens','CU eyes','static','Dash uplight','Mara: Only when the app won''t stop.','Wiper, breath','veo','planned',NULL,0,0,0,''),
('shot_10','sc4','last_fare_ep1','S4-01',9,34,4,'["ch_mara"]','loc_car','GPS suggests a turn; Dorne corrects toward the docks','CU dash map','static','Map cyan glow','Dorne (o.s.): Left, past the fence.','GPS chime','veo','planned',NULL,0,0,0,''),
('shot_11','sc5','last_fare_ep1','S5-01',10,38,4,'["ch_mara","ch_dorne"]','loc_ware','Car stops; Dorne does not move; rain ticks the roof','Static two-shot','static','Orange work lamp','Dorne: Wait here. Five minutes.','Idle engine','veo','planned',NULL,0,0,0,''),
('shot_12','sc7','last_fare_ep1','S7-03',11,42,2,'["ch_mara"]','loc_ware','Cut to black — title card: LAST FARE','Black','static','None → title','','Silence → low boom','image','planned',NULL,0,0,0,'Black screen ending.');

-- ---------- assets (approved clips for the 5 approved shots) ----------
INSERT INTO assets (id,project_id,shot_id,filename,type,source,rel_path,duration,resolution,fps,status,rating,version,seed,bytes,notes,created_at) VALUES
('clip_S1-01_A','last_fare_ep1','shot_1','S1-01_veo_v1.mp4','video','Veo route','clips/S1-01_v1.mp4',4,'1080x1920',24,'approved',5,1,182733,9400000,'',  '2026-06-10'),
('clip_S1-02_A','last_fare_ep1','shot_2','S1-02_veo_v2.mp4','video','Veo route','clips/S1-02_v2.mp4',4,'1080x1920',24,'approved',4,2,902551,9100000,'', '2026-06-10'),
('clip_S2-01_A','last_fare_ep1','shot_4','S2-01_veo_v1.mp4','video','Veo route','clips/S2-01_v1.mp4',4,'1080x1920',24,'approved',4,1,551020,9600000,'', '2026-06-10'),
('clip_S3-01_A','last_fare_ep1','shot_7','S3-01_veo_v1.mp4','video','Veo route','clips/S3-01_v1.mp4',4,'1080x1920',24,'approved',5,1,330418,9800000,'', '2026-06-10'),
('clip_S3-02_A','last_fare_ep1','shot_8','S3-02_img_v1.mp4','video','Imported (i2v)','clips/S3-02_v1.mp4',3,'1080x1920',24,'approved',5,1,771230,7200000,'', '2026-06-10'),
('mus_drone','last_fare_ep1',NULL,'tension_drone.wav','music','Imported','audio/music/tension_drone.wav',82,'—',NULL,'approved',0,1,NULL,NULL,'',  '2026-06-10'),
('sfx_rain','last_fare_ep1',NULL,'rain_bed.wav','sfx','Imported','audio/sfx/rain_bed.wav',82,'—',NULL,'approved',0,1,NULL,NULL,'', '2026-06-10');

UPDATE shots SET clip_id='clip_S1-01_A' WHERE id='shot_1';
UPDATE shots SET clip_id='clip_S1-02_A' WHERE id='shot_2';
UPDATE shots SET clip_id='clip_S2-01_A' WHERE id='shot_4';
UPDATE shots SET clip_id='clip_S3-01_A' WHERE id='shot_7';
UPDATE shots SET clip_id='clip_S3-02_A' WHERE id='shot_8';

-- ---------- timeline tracks ----------
INSERT INTO timeline_tracks (id,project_id,kind,ord,enabled) VALUES
('tk_video','last_fare_ep1','video',0,1),
('tk_voice','last_fare_ep1','voice',1,1),
('tk_music','last_fare_ep1','music',2,1),
('tk_sfx','last_fare_ep1','sfx',3,1),
('tk_caps','last_fare_ep1','captions',4,1),
('tk_over','last_fare_ep1','overlay',5,1);

-- ---------- timeline items (5 approved clips + beds + watermark) ----------
INSERT INTO timeline_items (id,track_id,project_id,ref_kind,ref_id,start,trim_in,trim_out,dur,vol,muted,fade_in,fade_out,transition,duck,ord,payload) VALUES
('ti_1','tk_video','last_fare_ep1','asset','clip_S1-01_A',0,0,4,4,0,1,0.5,0,'none',0,0,NULL),
('ti_2','tk_video','last_fare_ep1','asset','clip_S1-02_A',4,0,4,4,0,1,0,0,'cut',0,1,NULL),
('ti_3','tk_video','last_fare_ep1','asset','clip_S2-01_A',8,0,4,4,0,1,0,0,'cut',0,2,NULL),
('ti_4','tk_video','last_fare_ep1','asset','clip_S3-01_A',12,0,4,4,0,1,0,0,'cut',0,3,NULL),
('ti_5','tk_video','last_fare_ep1','asset','clip_S3-02_A',16,0,3,3,0,1,0,0.5,'crossfade',0,4,NULL),
('ti_mus','tk_music','last_fare_ep1','asset','mus_drone',0,0,NULL,19,-8,0,1.5,3,'cut',1,0,NULL),
('ti_rain','tk_sfx','last_fare_ep1','asset','sfx_rain',0,0,NULL,19,-10,0,0.8,2,'cut',0,0,NULL),
('ti_wm','tk_over','last_fare_ep1','title',NULL,0,0,NULL,19,0,0,0,0,'cut',0,0,'{"type":"watermark","text":"CinemaOS • Last Fare","pos":"bottom-right","opacity":0.5}');

-- ---------- captions (from dialogue timing) ----------
INSERT INTO captions (id,project_id,shot_id,text,start,end,ord) VALUES
('cap_1','last_fare_ep1','shot_3','One more.',8.4,10.0,0),
('cap_2','last_fare_ep1','shot_5','Pier 9. The old loading row.',15.4,18.2,1),
('cap_3','last_fare_ep1','shot_7','You work late often?',23.4,26.2,2);

-- ---------- Phase 4 route status ----------
INSERT OR IGNORE INTO api_route_status (route,model_id,status,detail,last_error,checked_at) VALUES
('gemini_text',NULL,'unknown','Not tested',NULL,NULL),
('gemini_structured_json',NULL,'unknown','Not tested',NULL,NULL),
('gemini_image',NULL,'manual_fallback','Manual import available',NULL,NULL),
('veo_video',NULL,'manual_fallback','Manual import available',NULL,NULL);

-- ---------- opening logs ----------
INSERT INTO command_logs (project_id,ts,level,source,command,msg) VALUES
('last_fare_ep1','10:21','ok','gen','gen.run','S3-01 generation complete via Veo route'),
('last_fare_ep1','10:44','warn','gen',NULL,'Veo route reports limited availability — image-to-video preferred'),
('last_fare_ep1','10:46','ok','system','creds.test','Gemini key validated · 4 models detected');

-- ---------- quota ledger ----------
INSERT INTO quota_events (project_id,ts,route,kind,shot_id,credits,note) VALUES
('last_fare_ep1','2026-06-10T10:21:00','veo','confirmed','shot_7',18,'S3-01'),
('last_fare_ep1','2026-06-10T10:25:00','image','confirmed','shot_8',2,'S3-02'),
('last_fare_ep1','2026-06-10T10:30:00','veo','confirmed','shot_1',18,'S1-01');
