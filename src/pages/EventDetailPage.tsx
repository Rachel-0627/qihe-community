import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Heart, Bookmark, Eye, Calendar, MapPin, Users } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useAuth } from '@/contexts/AuthContext';
import { fetchEventById, getUserInteractions, toggleInteractionV2, incrementContentView, registerEvent, cancelRegistration, getUserRegistrations, signInWithWechat } from '@/lib/api';
import { toast } from 'sonner';
import { notifyLoadFailed, notifyActionFailed, notifyNeedLogin } from '@/lib/feedback';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { totalCount } from '@/lib/utils';
import { getEventRegistrationCount } from '@/lib/eventRegistrationCount';
import type { EventItem, EventRegistrationField } from '@/types/types';
import ShareDialog, { ShareButton } from '@/components/common/ShareDialog';

function hhmm(d: Date) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDate(iso: string, lang: 'zh' | 'en') {
  const d = new Date(iso);
  const month =
    lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]
      : `${d.getMonth() + 1}月`;
  return `${d.getFullYear()} ${month} ${d.getDate()}, ${hhmm(d)}`;
}

/**
 * 活动时段。当天结束的只补一个时分（08:00 – 12:00），
 * 跨天的才写完整日期，否则「3 日 20:00 – 09:00」会让人以为是笔误。
 * 旧活动没录结束时间，就还是只显示开始时间。
 */
function formatRange(start: string, end: string | null | undefined, lang: 'zh' | 'en') {
  const head = formatDate(start, lang);
  if (!end) return head;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(e.getTime()) || e <= s) return head;
  const sameDay = s.toDateString() === e.toDateString();
  return `${head} – ${sameDay ? hhmm(e) : formatDate(end, lang)}`;
}

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const routeLocation = useLocation();

  const [item, setItem] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [guestRegistered, setGuestRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [registerDialogOpen, setRegisterDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', wechat: '', note: '' });
  const [registrationAnswers, setRegistrationAnswers] = useState<Record<string, string | string[]>>({});
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [formError, setFormError] = useState('');
  const [posterOpen, setPosterOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetchEventById(id)
      .then(setItem)
      .catch(() => notifyLoadFailed(t, { zh: '这个活动', en: 'this event' }, () => window.location.reload()))
      .finally(() => setLoading(false));
  }, [id, t]);

  useEffect(() => {
    const params = new URLSearchParams(routeLocation.search);
    if (params.get('registration') !== '1') return;
    setRegisterDialogOpen(true);
    params.delete('registration');
    const remainingQuery = params.toString();
    navigate(`${routeLocation.pathname}${remainingQuery ? `?${remainingQuery}` : ''}`, { replace: true });
  }, [routeLocation.pathname, routeLocation.search, navigate]);

  useEffect(() => {
    if (!id) return;
    incrementContentView('event', id)
      .then(() => setItem((prev) => prev ? { ...prev, views: prev.views + 1 } : prev))
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    if (user && id) {
      getUserInteractions(user.id)
        .then((res) => { setLiked(res.like.has(id)); setFavorited(res.favorite.has(id)); })
        .catch(() => {});
      getUserRegistrations(user.id)
        .then((ids) => setRegistered(ids.includes(id)))
        .catch(() => {});
    } else {
      setLiked(false);
      setFavorited(false);
      setRegistered(false);
      setGuestRegistered(false);
    }
  }, [user, id]);

  useEffect(() => {
    if (!registerDialogOpen || !user || form.name.trim()) return;
    const metadata = user.user_metadata ?? {};
    const name = profile?.nickname || metadata.nickname || metadata.name || '';
    const phone = profile?.phone || user.phone || '';
    if (name || phone) setForm((current) => ({
      ...current,
      name: current.name || name,
      phone: current.phone || phone,
    }));
  }, [registerDialogOpen, user, profile, form.name]);

  const handleInteraction = useCallback(async (type: 'like' | 'favorite') => {
    if (!user || !item) { notifyNeedLogin(t); return; }
    try {
      const res = await toggleInteractionV2(user.id, 'event', item.id, type);
      if (type === 'like') setLiked(res.action === 'added');
      else setFavorited(res.action === 'added');
      setItem((prev) => prev ? { ...prev, likes: res.likes, favorites: res.favorites } : prev);
      if (res.action === 'added') {
        toast.success(type === 'like' ? t('已点赞', 'Liked') : t('已收藏', 'Favorited'));
        if (res.actor_xp > 0) {
          toast.success(t(`+${res.actor_xp} XP`, `+${res.actor_xp} XP`));
          refreshProfile().catch(() => {});
        }
      }
    } catch { notifyActionFailed(t); }
  }, [user, item, t, refreshProfile]);

  const resetForm = useCallback(() => {
    setForm({ name: '', phone: '', wechat: '', note: '' });
    setRegistrationAnswers({});
    setPrivacyConsent(false);
    setFormError('');
  }, []);

  const openRegisterDialog = useCallback(() => {
    if (!item) return;
    resetForm();
    if (user) {
      const metadata = user.user_metadata ?? {};
      setForm((current) => ({
        ...current,
        name: profile?.nickname || metadata.nickname || metadata.name || '',
        phone: profile?.phone || user.phone || '',
      }));
    }
    setRegisterDialogOpen(true);
  }, [user, profile, item, resetForm]);

  const handleWechatLogin = useCallback(async () => {
    const redirect = new URL(window.location.href);
    redirect.searchParams.set('registration', '1');
    try {
      await signInWithWechat(redirect.toString());
    } catch {
      toast.error(t('微信授权暂不可用，请稍后再试', 'WeChat authorization is unavailable. Please try again later.'));
    }
  }, [t]);

  const handleRegister = useCallback(async () => {
    if (!item) return;
    if (registered && user) {
      // 取消报名
      setBusy(true);
      try {
        const res = await cancelRegistration(item.id);
        if (typeof res.registered === 'number') {
          setItem((prev) => prev ? { ...prev, registered: res.registered as number } : prev);
        }
        if (!res.success) {
          if (res.reason === 'not_registered') {
            setRegistered(false);
            toast.error(t('你尚未报名该活动', 'You are not registered for this event'));
          } else {
            toast.error(t('活动不存在或已下线', 'Event not found'));
          }
          setBusy(false);
          return;
        }
        setRegistered(false);
        toast.success(t('已取消报名', 'Registration cancelled'));
      } catch {
        toast.error(t('取消报名失败', 'Cancellation failed'));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (guestRegistered) return;

    // 提交报名表单
    const trimmedName = form.name.trim();
    const trimmedPhone = form.phone.trim();
    const trimmedWechat = form.wechat.trim();
    if (!trimmedName) {
      setFormError(t('请填写姓名', 'Please enter your name'));
      return;
    }
    if (!trimmedWechat) {
      setFormError(t('请填写微信号', 'Please enter your WeChat ID'));
      return;
    }
    if (!privacyConsent) {
      setFormError(t('请先同意信息使用说明', 'Please agree to the information use notice'));
      return;
    }
    const fields = item.registration_fields ?? [];
    const missingField = fields.find((field) => {
      if (!field.required) return false;
      const value = registrationAnswers[field.id];
      return Array.isArray(value) ? value.length === 0 : !value?.trim();
    });
    if (missingField) {
      setFormError(t(`请填写：${missingField.label}`, `Please complete: ${missingField.label}`));
      return;
    }
    setFormError('');
    setBusy(true);
    try {
      const answers = fields.flatMap((field) => {
        const value = registrationAnswers[field.id];
        if (value === undefined || (Array.isArray(value) ? value.length === 0 : !value.trim())) return [];
        return [{ id: field.id, label: field.label, value }];
      });
      const res = await registerEvent(item.id, {
        name: trimmedName,
        phone: trimmedPhone,
        wechat: trimmedWechat,
        note: form.note.trim(),
        registration_answers: answers,
        privacy_consent: privacyConsent,
      });
      if (typeof res.registered === 'number') {
        setItem((prev) => prev ? { ...prev, registered: res.registered as number } : prev);
      }
      if (!res.success) {
        if (res.reason === 'already_registered') {
          if (user) setRegistered(true);
          else setGuestRegistered(true);
          toast.error(t('这个微信号已报名该活动', 'This WeChat ID is already registered for this event'));
        } else if (res.reason === 'full') {
          toast.error(t('名额已满', 'This event is fully booked'));
        } else if (res.reason === 'required_field') {
          const label = fields.find((field) => field.id === res.field_id)?.label ?? '';
          toast.error(t(`请填写：${label}`, `Please complete: ${label}`));
        } else if (res.reason === 'wechat_required') {
          setFormError(t('请填写微信号', 'Please enter your WeChat ID'));
        } else if (res.reason === 'invalid_name') {
          setFormError(t('请填写姓名，且不超过 120 个字符', 'Enter a name no longer than 120 characters'));
        } else if (res.reason === 'consent_required') {
          setFormError(t('请先同意信息使用说明', 'Please agree to the information use notice'));
        } else if (res.reason === 'invalid_fields') {
          toast.error(t('报名信息格式有误，请检查后重试', 'Some answers are invalid. Please review and try again.'));
        } else {
          toast.error(t('活动不存在或已下线', 'Event not found'));
        }
        return;
      }
      if (user) setRegistered(true);
      else setGuestRegistered(true);
      setRegisterDialogOpen(false);
      resetForm();
      toast.success(t('报名成功', 'Registered successfully'));
    } catch {
      toast.error(t('报名失败，请稍后再试', 'Registration failed'));
    } finally {
      setBusy(false);
    }
  }, [user, item, registered, guestRegistered, form, registrationAnswers, privacyConsent, resetForm, t]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-8">
        <Skeleton className="h-6 w-20 bg-muted" />
        <Skeleton className="mt-6 h-10 w-3/4 bg-muted" />
        <Skeleton className="mt-8 aspect-[4/3] w-full bg-muted" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center md:px-8">
        <p className="editorial-label">{t('未找到活动', 'Event not found')}</p>
        <Button variant="outline" className="mt-6" onClick={() => navigate('/events')}>{t('返回城市组局', 'Back to Events')}</Button>
      </div>
    );
  }

  const title = lang === 'en' && item.title_en ? item.title_en : item.title;
  const summary = lang === 'en' && item.summary_en ? item.summary_en : item.summary;
  const city = lang === 'en' && item.city_en ? item.city_en : item.city;
  const theme = lang === 'en' && item.theme_en ? item.theme_en : item.theme;
  const location = lang === 'en' && item.location_en ? item.location_en : item.location;
  const registeredCount = getEventRegistrationCount(item.registered, item.base_registered);
  const pct = item.capacity > 0 ? Math.min(100, Math.round((registeredCount / item.capacity) * 100)) : 0;
  const full = registeredCount >= item.capacity;
  const registrationFormReady = Array.isArray(item.registration_fields);

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-16">
      <Link to="/events" className="inline-flex items-center gap-1 font-mono-label text-xs uppercase tracking-wider text-muted-foreground hover:text-accent">
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('返回城市组局', 'Back to events')}
      </Link>

      <header className="mt-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="editorial-label text-accent">{city}</span>
          <span className="border border-border px-2 py-0.5 font-mono-label text-[10px] uppercase tracking-wider text-muted-foreground">{theme}</span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-medium leading-tight tracking-tight text-foreground text-balance md:text-4xl">{title}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">{summary}</p>
        <div className="mt-6 flex items-center justify-between border-y border-border py-4">
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => handleInteraction('like')} className={`flex items-center gap-1.5 font-mono-label text-xs transition-colors ${liked ? 'text-accent' : 'text-muted-foreground hover:text-foreground'}`}>
              <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />{totalCount(item.likes, item.base_likes)}
            </button>
            <button type="button" onClick={() => handleInteraction('favorite')} className={`flex items-center gap-1.5 font-mono-label text-xs transition-colors ${favorited ? 'text-accent' : 'text-muted-foreground hover:text-foreground'}`}>
              <Bookmark className={`h-4 w-4 ${favorited ? 'fill-current' : ''}`} />{totalCount(item.favorites, item.base_favorites)}
            </button>
            <span className="flex items-center gap-1.5 font-mono-label text-xs text-muted-foreground">
              <Eye className="h-4 w-4" />{totalCount(item.views, item.base_views)}
            </span>
          </div>
          <ShareButton onClick={() => setPosterOpen(true)} />
        </div>
      </header>

      {item.cover_url && (
        <div className="mt-8 overflow-hidden border border-border bg-card">
          <div className="bg-[var(--media-frame)] p-2 md:p-[10px]">
            <img
              src={item.cover_url}
              alt={title}
              loading="lazy"
              className="w-full rounded-md border border-border object-cover brightness-[.9] saturate-[.9]"
            />
          </div>
        </div>
      )}

      {item.video_url && (
        <div className="mt-6 aspect-video w-full overflow-hidden border border-border bg-card">
          <video src={item.video_url} controls className="h-full w-full" />
        </div>
      )}

      <div className="mt-8 space-y-4 border border-border bg-card p-5">
        <div className="flex items-center gap-2 font-mono-label text-sm text-muted-foreground">
          <Calendar className="h-4 w-4 shrink-0" />
          {formatRange(item.event_date, item.event_end_date, lang)}
        </div>
        <div className="flex items-center gap-2 font-mono-label text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0" />
          {location}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between font-mono-label text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{registeredCount}/{item.capacity}</span>
            <span>{pct}%</span>
          </div>
          <Progress value={pct} className="h-1" />
        </div>
        <Button
          onClick={registered ? handleRegister : guestRegistered ? undefined : openRegisterDialog}
          disabled={busy || (!registered && full) || guestRegistered || (!registered && !registrationFormReady)}
          variant={registered ? 'outline' : 'default'}
          className="w-full font-mono-label text-xs uppercase tracking-wider"
        >
          {registered ? t('取消报名', 'Cancel registration') : guestRegistered ? t('已提交报名', 'Registration submitted') : full ? t('名额已满', 'Sold out') : !registrationFormReady ? t('报名表更新中', 'Registration form updating') : t('立即报名', 'Register now')}
        </Button>
        {!registrationFormReady && <p className="mt-2 text-center text-xs text-muted-foreground">{t('报名服务正在升级，请稍后再试。', 'Registration is being updated. Please try again shortly.')}</p>}
      </div>

      {/* 活动报名表单弹窗 */}
      <Dialog open={registerDialogOpen} onOpenChange={setRegisterDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">{t('活动报名', 'Event Registration')}</DialogTitle>
            <DialogDescription className="text-pretty">
              {t('请填写真实信息，方便活动方与你联系。每个活动仅限报名一次。', 'Please fill in your real information so the organizer can reach you. Each event can only be registered once.')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {!user && (
              <Button type="button" variant="outline" onClick={handleWechatLogin} className="w-full border-[#07c160] bg-[#07c160] text-white hover:bg-[#06ad56] hover:text-white">
                {t('微信扫码登录 / 注册', 'Continue with WeChat')}
              </Button>
            )}
            <p className="text-center text-xs text-muted-foreground">
              {user ? t('姓名和已有手机号会自动带入；微信号仍需填写', 'Name and saved phone are prefilled; enter your WeChat ID below') : t('登录可带入已有姓名和手机号；微信号仍需填写，也可以不登录直接填表', 'Sign in to prefill saved name and phone; WeChat ID is still required, or continue without an account')}
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="reg-name" className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('姓名', 'Name')} *</Label>
              <Input id="reg-name" value={form.name} maxLength={120} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="px-3" placeholder={t('你的姓名', 'Your name')} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-phone" className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('手机号（选填）', 'Phone (optional)')}</Label>
                <Input id="reg-phone" type="tel" value={form.phone} maxLength={40} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className="px-3" placeholder={t('手机号码', 'Phone number')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-wechat" className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('微信号', 'WeChat ID')} *</Label>
                <Input id="reg-wechat" value={form.wechat} maxLength={128} onChange={(e) => setForm((f) => ({ ...f, wechat: e.target.value }))} required className="px-3" placeholder={t('请填写微信号', 'Your WeChat ID')} />
              </div>
            </div>
            {(item.registration_fields ?? []).map((field) => (
              <RegistrationFieldInput
                key={field.id}
                field={field}
                value={registrationAnswers[field.id]}
                onChange={(value) => setRegistrationAnswers((answers) => ({ ...answers, [field.id]: value }))}
                t={t}
              />
            ))}
            <div className="space-y-1.5">
              <Label htmlFor="reg-note" className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">{t('备注', 'Note')}</Label>
              <Textarea id="reg-note" value={form.note} maxLength={2000} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} className="px-3" rows={3} placeholder={t('其他需要说明的事项', 'Anything else')} />
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <input type="checkbox" checked={privacyConsent} onChange={(e) => setPrivacyConsent(e.target.checked)} className="mt-0.5 accent-primary" />
              <span>{t('我同意主办方使用以上信息处理本次活动报名并与我联系。', 'I agree that the organizer may use this information to manage this event registration and contact me.')}</span>
            </label>
            {formError && <p className="text-sm text-destructive text-pretty">{formError}</p>}
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 font-mono-label text-xs uppercase tracking-wider" onClick={() => setRegisterDialogOpen(false)} disabled={busy}>
                {t('取消', 'Cancel')}
              </Button>
              <Button className="flex-1 font-mono-label text-xs uppercase tracking-wider" onClick={handleRegister} disabled={busy}>
                {busy ? t('提交中…', 'Submitting…') : t('确认报名', 'Confirm')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    {/* 分享海报 */}
      <ShareDialog
        open={posterOpen}
        onOpenChange={setPosterOpen}
        title={title}
        shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/events/${item.id}`}
      />
    </article>
  );
}

function RegistrationFieldInput({
  field,
  value,
  onChange,
  t,
}: {
  field: EventRegistrationField;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  t: (zh: string, en: string) => string;
}) {
  const id = `reg-custom-${field.id}`;
  const inputClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm';
  const options = field.options ?? [];

  let input: React.ReactNode;
  if (field.type === 'textarea') {
    input = <Textarea id={id} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} rows={3} />;
  } else if (field.type === 'select') {
    input = (
      <select id={id} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="">{t('请选择', 'Choose an option')}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    );
  } else if (field.type === 'multiselect') {
    input = (
      <select
        id={id}
        multiple
        value={Array.isArray(value) ? value : []}
        onChange={(e) => onChange(Array.from(e.currentTarget.selectedOptions, (option) => option.value))}
        className={inputClass}
        size={Math.min(4, Math.max(2, options.length))}
      >
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    );
  } else {
    const type = field.type === 'phone' ? 'tel' : field.type === 'email' ? 'email' : 'text';
    input = <Input id={id} type={type} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className="px-3" />;
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-mono-label text-xs uppercase tracking-wider text-muted-foreground">
        {field.label}{field.required ? ' *' : ` · ${t('选填', 'optional')}`}
      </Label>
      {input}
    </div>
  );
}
