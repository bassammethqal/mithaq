# وثيقة الهندسة والمواصفات النهائية — مشروع ميثاق (MITHAQ)

> **حالة المشروع:** مرحلة اعتماد التصميم المعماري وقاعدة البيانات (لم يبدأ التنفيذ البرمجي أو إنشاء الجداول بعد).

---

## 1. تعريف المنتج وأهدافه

**ميثاق (MITHAQ)** هو تطبيق ويب تقدمي (PWA) مصمم **بالعربية أولاً (Arabic First)** مع دعم كامل للاتجاه من اليمين إلى اليسار (**RTL**)، يهدف إلى مساعدة أفراد العائلة الواحدة على متابعة العبادات اليومية والموسمية، وتعزيز التنافس الإيجابي والتحفيز الإيماني فيما بينهم في بيئة خاصة وآمنة.

> **مبدأ أساسي:** النقاط والترتيب في التطبيق هي **وسيلة تحفيز وتشجيع فقط**، وليست بأي حال مقياساً للإيمان أو القبول عند الله.

---

## 2. الهوية البصرية والتصميم (Minimal Islamic)

- **الفلسفة التصميمية:** واجهة عصرية نظيفة، هادئة، وبسيطة تركز على سهولة الاستخدام اليومي وتبتعد عن الزخارف الكثيفة.
- **الاتجاه والخطوط:** Arabic First + RTL بالكامل، مع خطوط عربية واضحة ومريحة للقراءة.
- **لوحة الألوان المعتمدة:**
  - **الأساسي (Primary):** أخضر داكن (`#1B4332` أو ما يقاربه)
  - **الثانوي (Secondary):** أخضر زيتوني (`#52796F`)
  - **الخلفيات (Background):** أبيض مائل للعاجي (`#FAF9F6`)
  - **البطاقات (Surface / Cards):** أبيض نقي (`#FFFFFF`)
  - **النصوص (Text):** رمادي فحمي (`#1F2937`)
  - **حالة الإنجاز (Success):** أخضر هادئ (`#2D6A4F`)
  - **التنبيهات والتمييز (Warning / Accent):** ذهبي هادئ (`#C9A227`)

---

## 3. الأدوار وتعدد العائلات

- **تعدد العائلات (Many-to-Many):** يمكن للمستخدم الانضمام إلى أكثر من عائلة (مثل عائلة الأب وعائلة الزوج) عبر جدول `family_members`، مع توفير **واجهة تبديل سريعة** بين العائلات.
- **الأدوار المعتمدة:**
  1. **مالك المنصة (Platform Owner):** إدارة النظام العام والصيانة والدعم الفني دون التدخل في خصوصية العائلات.
  2. **مسؤول العائلة (Admin):** إدارة العائلة، الدعوات، العبادات، البرامج، وإعدادات العائلة، مع إمكانية **نقل مسؤولية العائلة** لعضو آخر.
  3. **عضو العائلة (Member):** تسجيل الإنجازات، متابعة البرامج، والاطلاع على لوحة المنافسة.
- **قيود مسؤول العائلة:**
  - لا يمكنه الاطلاع على البيانات أو العبادات الخاصة للأعضاء (`is_private = true`).
  - لا يمكنه تعديل أو حذف النتائج والسجلات التاريخية لأي عضو.

---

## 4. معادلة الالتزام وتوقيت العائلة

- **معادلة نسبة الالتزام:**
  $$\text{نسبة الالتزام} = \left( \frac{\text{المهام المستحقة المنجزة}}{\text{إجمالي المهام المستحقة للعضو في الفترة}} \right) \times 100$$
  - تُستبعد المهام غير المخصصة للعضو أو التي لم يبدأ وقت استحقاقها بعد.
- **توقيت العائلة:** تُحسب حدود اليوم (بداية اليوم ونهايته) بناءً على **التوقيت المحلي للعائلة** (`timezone` في `family_settings`).
- **نافذة التعديل:** يُسمح بتسجيل أو تعديل إنجازات **اليوم الحالي وآخر 48 ساعة فقط**؛ وما قبل ذلك يُغلق تلقائياً لحماية نزاهة السجل التاريخي.

---

## 5. حالات الإنجاز والمزامنة دون اتصال (PWA)

- **حالات الإنجاز الثلاث:**
  1. **مكتمل (`completed`):** تم الإنجاز والمزامنة بنجاح مع السحابة.
  2. **ملغى (`cancelled`):** تم التراجع عن الإنجاز ضمن نافذة الـ 48 ساعة.
  3. **قيد المزامنة (`pending_sync`):** محفوظ محلياً أثناء انقطاع الإنترنت وبانتظار المزامنة.
- **التمييز البصري:** عرض أيقونة/شارة واضحة تميّز السجل المحفوظ محلياً (`قيد المزامنة`) عن السجل المزامن سحابياً.
- **منع التكرار (Idempotency):**
  - استخدام مفتاح فريد لكل عملية تسجيل من العميل (`client_mutation_id` / `idempotency_key`).
  - فرض قيود فريدة (`UNIQUE`) في قاعدة البيانات على مستوى `(worship_id, user_id, target_date)` لمنع تكرار السجلات عند إعادة المحاولة أو المزامنة.

---

## 6. تصميم قاعدة البيانات المعتمدة (15 جدولاً)

> **قاعدة عامة:** لا يوجد حذف فعلي (`Hard Delete`) للبيانات الأساسية أو التاريخية؛ يتم الاعتماد على **التعطيل والأرشفة (`Soft Delete` عبر `is_active` / `archived_at`)**.

*(ملاحظة: تم إدراج الجداول الـ 14 المحددة في المتطلبات، وإضافة جدول `notifications` كجدول رقم 15 لدعم التنبيهات والتشجيع، ويمكن تعديله أو استبداله حسب المراجعة).*

| # | اسم الجدول | الوصف والأعمدة الرئيسية | العلاقات والقيود |
| :--- | :--- | :--- | :--- |
| 1 | `profiles` | بيانات المستخدم: `id` (UUID, PK), `full_name`, `avatar_url`, `is_platform_owner` (bool), `created_at`, `updated_at` | يرتبط بـ `auth.users(id)` |
| 2 | `families` | العائلات: `id` (UUID, PK), `name`, `description`, `created_by` (UUID), `is_active` (bool), `archived_at`, `created_at` | `created_by` -> `profiles(id)` |
| 3 | `family_members` | عضوية العائلات: `id` (PK), `family_id`, `user_id`, `role` (`admin` \| `member`), `is_active`, `joined_at`, `left_at` | `UNIQUE(family_id, user_id)` |
| 4 | `family_invites` | رموز الدعوة: `id` (PK), `family_id`, `code` (UNIQUE), `created_by`, `max_uses`, `uses_count`, `expires_at`, `is_active`, `created_at` | `family_id` -> `families(id)` |
| 5 | `worships` | العبادات: `id` (PK), `family_id`, `title`, `type` (`boolean` \| `quantity`), `unit`, `target_value`, `points`, `is_private` (bool), `created_by`, `is_active`, `archived_at`, `created_at` | `family_id` -> `families(id)` |
| 6 | `worship_assignments` | تخصيص العبادات للأعضاء: `id` (PK), `worship_id`, `user_id`, `is_active`, `assigned_at` | `UNIQUE(worship_id, user_id)` |
| 7 | `worship_schedules` | جدول استحقاق العبادة: `id` (PK), `worship_id`, `frequency` (`daily` \| `weekly` \| `custom`), `days_of_week` (int[]), `start_date`, `end_date` | `worship_id` -> `worships(id)` |
| 8 | `worship_completions` | سجل الإنجازات: `id` (PK), `family_id`, `worship_id`, `user_id`, `target_date` (DATE), `value` (numeric), `status` (`completed` \| `cancelled`), `idempotency_key` (UNIQUE), `completed_at`, `updated_at` | `UNIQUE(worship_id, user_id, target_date)` |
| 9 | `programs` | البرامج الإيمانية: `id` (PK), `family_id`, `title`, `description`, `start_date`, `end_date`, `is_active`, `archived_at`, `created_by`, `created_at` | `family_id` -> `families(id)` |
| 10 | `program_worships` | عبادات البرنامج: `id` (PK), `program_id`, `worship_id`, `bonus_points` | `UNIQUE(program_id, worship_id)` |
| 11 | `program_members` | المشاركون في البرنامج: `id` (PK), `program_id`, `user_id`, `joined_at`, `is_active` | `UNIQUE(program_id, user_id)` |
| 12 | `points_ledger` | دفتر النقاط التاريخي: `id` (PK), `family_id`, `user_id`, `completion_id`, `points_delta` (int), `reason`, `created_at` | يحفظ النقاط وقت التسجيل ولا يُعدّل |
| 13 | `family_settings` | إعدادات العائلة: `family_id` (PK, FK), `timezone` (text, default `Asia/Riyadh`), `allow_48h_edit` (bool), `show_leaderboard_points` (bool), `updated_at` | `1:1` مع `families(id)` |
| 14 | `audit_logs` | سجل التدقيق: `id` (PK), `family_id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata` (jsonb), `created_at` | للقراءة فقط (Append-only) |
| 15 | `notifications` | التنبيهات والتشجيع: `id` (PK), `family_id`, `user_id`, `title`, `body`, `is_read` (bool), `created_at` | `user_id` -> `profiles(id)` |

---

## 7. سياسات العزل والأمان (RLS Policies)

تُفعّل سياسة **Row Level Security (RLS)** على جميع الجداول الـ 15 في PostgreSQL/Supabase:

1. **العزل الأساسي للعائلة:**
   - لا يمكن لأي مستخدم قراءة أي صف في `families`, `family_members`, `worships`, `programs`, `points_ledger`, `family_settings`, `audit_logs` إلا إذا كان عضواً نشطاً (`is_active = true`) في نفس `family_id`.
2. **حماية الخصوصية (`is_private`):**
   - في `worships` و `worship_completions`: إذا كانت العبادة خاصة (`is_private = true`)، يُسمح بالوصول لصاحبها فقط (`user_id = auth.uid()`)، ويُمنع حتى مسؤول العائلة (`Admin`) من الاطلاع عليها.
3. **صلاحيات مسؤول العائلة (`Admin`):**
   - يملك صلاحية `INSERT` و `UPDATE` (للتعطيل والأرشفة فقط) على `worships`, `worship_schedules`, `worship_assignments`, `programs`, `family_invites`, `family_settings` الخاصة بعائلته.
   - يُمنع من تعديل أو حذف صفوف `worship_completions` أو `points_ledger` الخاصة بأعضاء آخرين.
4. **صلاحيات العضو (`Member`):**
   - يملك صلاحية تسجيل وتعديل إنجازاته الشخصية في `worship_completions` ضمن نافذة اليوم الحالي وآخر 48 ساعة فقط (يتم التحقق منها عبر دالة/Policy في قاعدة البيانات).
5. **سجلات التدقيق (`audit_logs`) ودفتر النقاط (`points_ledger`):**
   - للقراءة فقط (`SELECT`) لأعضاء العائلة، وتُكتب عبر دوال خادم موثوقة (`SECURITY DEFINER` أو Triggers) لمنع التلاعب المباشر.

---

## 8. خارطة التنفيذ (5 مراحل) والرحلة الذهبية

### الرحلة الذهبية (Golden Path — معيار النجاح الأول)
> إنشاء عائلة $\leftarrow$ توليد دعوة $\leftarrow$ انضمام عضو $\leftarrow$ إضافة عبادة يومية $\leftarrow$ تسجيل إنجاز $\leftarrow$ احتساب النقاط ونسبة الالتزام $\leftarrow$ تحديث لوحة المنافسة.

### المراحل الخمس للتنفيذ
1. **المرحلة 1: التأسيس والهوية (Setup & Auth)**
   - تأسيس مشروع Next.js + TypeScript + Tailwind CSS (RTL + Minimal Islamic).
   - ربط Supabase Auth وإعداد PWA الأساسي (`manifest.json`).
   - *معيار القبول:* تسجيل الدخول بنجاح، ظهور الواجهة بالعربية RTL، وتثبيت التطبيق.
2. **المرحلة 2: قاعدة البيانات والعائلات (DB & Families)**
   - تطبيق الجداول الـ 15 وسياسات RLS في Supabase.
   - بناء تدفق إنشاء العائلة، الدعوات، الانضمام، والتبديل بين العائلات.
   - *معيار القبول:* عزل تام لبيانات كل عائلة، ونجاح انضمام عضو جديد برمز الدعوة.
3. **المرحلة 3: العبادات وتسجيل الإنجازات (Worships & Completions)**
   - إدارة العبادات (ثنائية/كمية، خاصة/عامة، أرشفة)، والتخصيص والجداول.
   - شاشة اليوم لتسجيل الإنجازات ضمن نافذة 48 ساعة حسب توقيت العائلة.
   - *معيار القبول:* إتمام الرحلة الذهبية كاملة وظهور النقاط ونسبة الالتزام ولوحة المنافسة.
4. **المرحلة 4: العمل دون اتصال والمزامنة (Offline-First PWA)**
   - تفعيل Service Worker والتخزين المحلي (IndexedDB) لحالات `pending_sync`.
   - المزامنة التلقائية عند عودة الاتصال مع `idempotency_key`.
   - *معيار القبول:* تسجيل إنجاز دون إنترنت ثم مزامنته تلقائياً دون تكرار.
5. **المرحلة 5: البرامج الإيمانية والتدقيق (Programs & Polish)**
   - بناء البرامج الموسمية، الإحصائيات التاريخية، ونقل مسؤولية العائلة.
   - *معيار القبول:* اكتمال جميع المتطلبات واختبار الأمان والأداء.
