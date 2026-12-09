import { isSupabaseConfigured, resolveMediaUrl, supabase } from './supabase';
import { inferProductClassification } from './classification';

export type LeadPayload = {
  name: string;
  email: string;
  phone: string;
  message: string;
  source?: string;
};

export type LeadDto = {
  id: number;
  referenceId: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  source: string;
  status: string;
  createdAt: string;
};

export type LeadResponse = {
  message: string;
  lead: LeadDto;
};

export type ChatApiResponse = {
  sessionId: string;
  reply: string;
  stage: 'new' | 'greeted';
  showSupportLinks: boolean;
};

export type ChatHistoryMessage = {
  id: number;
  sessionId: string;
  role: 'user' | 'bot';
  text: string;
  showSupportLinks: boolean;
  createdAt: string;
};

export type ProductSpec = {
  label: string;
  value: string;
};

export type CatalogProductDto = {
  name: string;
  href: string;
  image: string;
  productType: string;
  itemCode: string;
  application: string;
  segment: string;
  sensingType: string;
  videoUrl?: string;
  datasheetUrl?: string;
  instructionManualUrl?: string;
  specs?: ProductSpec[];
};

export type HighlightedProductDto = {
  id: string;
  name: string;
  image: string;
  tagline: string;
  highlight: string;
  desc: string;
  features: string[];
  specs: ProductSpec[];
  apps: string[];
  principle: string;
  certs: string[];
  category?: string;
  application: string;
  segment: string;
  sensingType: string;
  videoUrl?: string;
  datasheetUrl?: string;
  instructionManualUrl?: string;
};

export type FeaturedProductDto = {
  name: string;
  type: string;
  description: string;
  image: string;
  features: string[];
  details: string[];
  learnMoreHref: string;
  videoUrl?: string;
  datasheetUrl?: string;
  instructionManualUrl?: string;
};

export type ProductsApiResponse = {
  highlighted: HighlightedProductDto[];
  catalog: CatalogProductDto[];
};

export type IndustryDto = {
  name: string;
  desc: string;
  color: string;
  href: string;
};

export type StatDto = {
  label: string;
  value: number;
  suffix: string;
  desc: string;
};

export type RnDDto = {
  foundedYear: number;
  annualInvestment: string;
  teamSize: string;
  summary: string;
  activities: string[];
  expertise: string[];
  highlights: Array<{ key: string; label: string; value: string }>;
  milestones: Array<{ year: string; title: string; desc: string; tag: string }>;
};

export type TeamMemberDto = {
  name: string;
  role: string;
  image: string;
  desc: string;
};

export type MediaAssetDto = {
  id: number;
  src: string;
};

export type AboutDto = {
  pillars: Array<{ key: string; title: string; desc: string }>;
  images: MediaAssetDto[];
};

export type HeroDto = {
  backgroundImage: string;
  logoImage: string;
  badge?: string;
};

export type GalleryDto = {
  installations: MediaAssetDto[];
  stalls: MediaAssetDto[];
  videos: MediaAssetDto[];
};

export type ClientDto = {
  id: number;
  name: string;
  category: string;
  logoUrl?: string;
};

export class ApiValidationError extends Error {
  fields: Record<string, string>;

  constructor(message: string, fields: Record<string, string> = {}) {
    super(message);
    this.fields = fields;
  }
}

const API_TIMEOUT_MS = 15000;

/**
 * Supabase requests can stay pending indefinitely when the endpoint is
 * unreachable. Race them against a timer so loading states always resolve to
 * a real error instead of spinning forever.
 */
function withTimeout<T>(
  operation: PromiseLike<T>,
  message = 'Unable to load right now. Please check your connection and try again.',
  ms = API_TIMEOUT_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    Promise.resolve(operation).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function getClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Unable to connect right now. Please try again shortly.');
  }
  return supabase;
}

function mapLeadRow(row: Record<string, unknown>): LeadDto {
  return {
    id: Number(row.id),
    referenceId: String(row.reference_id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone),
    message: String(row.message),
    source: String(row.source ?? 'website-contact-form'),
    status: String(row.status ?? 'new'),
    createdAt: String(row.created_at),
  };
}

function validateLeadPayload(payload: LeadPayload) {
  const name = payload.name.trim();
  const email = payload.email.trim();
  const phone = payload.phone.trim();
  const message = payload.message.trim();

  const fields: Record<string, string> = {};
  if (name.length < 2) fields.name = 'Please enter your full name (at least 2 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = 'Please enter a valid email address.';
  if (phone.replace(/[^0-9+]/g, '').length < 7) fields.phone = 'Please enter a valid phone number.';
  if (message.length < 3) fields.message = 'Please enter a brief message.';

  if (Object.keys(fields).length > 0) {
    throw new ApiValidationError('Validation failed', fields);
  }
  return { name, email, phone, message };
}

export function submitLead(payload: LeadPayload): Promise<LeadResponse> {
  return withTimeout(submitLeadInner(payload), 'Unable to send your message right now. Please try again.');
}

async function submitLeadInner(payload: LeadPayload): Promise<LeadResponse> {
  const clean = validateLeadPayload(payload);
  const client = getClient();
  const randomSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const referenceId = `SAP-${Date.now().toString(36).toUpperCase()}-${randomSuffix}`;
  const source = payload.source?.trim() || 'website-contact-form';

  const { data, error } = await client
    .from('leads')
    .insert({
      reference_id: referenceId,
      name: clean.name,
      email: clean.email,
      phone: clean.phone,
      message: clean.message,
      source,
      status: 'new',
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to submit enquiry.');
  }

  return {
    message: 'Enquiry received successfully. Our team will contact you within 24 business hours.',
    lead: mapLeadRow(data as Record<string, unknown>),
  };
}

async function buildSupabaseChatReply(
  rawQuery: string,
  currentStage: 'new' | 'greeted',
): Promise<ChatApiResponse> {
  const client = getClient();
  const q = rawQuery.toLowerCase().trim();

  if (
    currentStage === 'new' &&
    (q === 'hi' ||
      q === 'hello' ||
      q === 'hey' ||
      q.includes('good morning') ||
      q.includes('good afternoon') ||
      q.includes('good evening'))
  ) {
    return {
      sessionId: '',
      reply:
        'Hello and greetings from Sapcon Instruments. I can help with products, featured specs, R&D, applications, article/news updates, and partner/dealer contacts. Please ask your question.',
      stage: 'greeted',
      showSupportLinks: false,
    };
  }

  const [productsRes, partnersRes, articlesRes, industriesRes, siteRes] = await Promise.all([
    client.from('products').select('item_code, name, product_type'),
    client.from('partners').select('region, location, company, contact_person, email, phone'),
    client.from('articles').select('title, category, summary, author, date, read_time, keywords'),
    client.from('industries').select('name'),
    client.from('site_content').select('key, data').in('key', ['featured_elixir', 'rnd']),
  ]);

  const products = (productsRes.data ?? []) as Array<{ item_code: string; name: string; product_type: string }>;
  const partners = (partnersRes.data ?? []) as Array<{
    region: string;
    location: string;
    company: string;
    contact_person: string | null;
    email: string | null;
    phone: string;
  }>;
  const articles = (articlesRes.data ?? []) as Array<{
    title: string;
    category: string;
    summary: string;
    author: string;
    date: string;
    read_time: string;
    keywords: string[];
  }>;
  const industries = (industriesRes.data ?? []) as Array<{ name: string }>;
  const siteMap = new Map(
    ((siteRes.data ?? []) as Array<{ key: string; data: Record<string, unknown> }>).map((r) => [r.key, r.data]),
  );

  if (q.includes('featured') || q.includes('elixir') || q.includes('orbit-lite') || q.includes('rpl')) {
    const feat = siteMap.get('featured_elixir') as Partial<FeaturedProductDto> | undefined;
    if (feat?.name) {
      const specsList = (feat.details ?? []).slice(0, 6).join('\n');
      return {
        sessionId: '',
        reply: `Featured Product: ${feat.name}${feat.type ? ` (${feat.type})` : ''}\n\n${feat.description ?? ''}${specsList ? `\n\n${specsList}` : ''}`.trim(),
        stage: 'greeted',
        showSupportLinks: true,
      };
    }
    return {
      sessionId: '',
      reply:
        'Visit our Featured Product or All Products catalog for full specifications on our latest level & flow instrumentation.',
      stage: 'greeted',
      showSupportLinks: true,
    };
  }

  const matchedPartner = partners.find((p) => q.includes(p.location.toLowerCase()));
  if (matchedPartner) {
    const who = matchedPartner.contact_person ? `Contact: ${matchedPartner.contact_person}\n` : '';
    const email = matchedPartner.email ? `Email: ${matchedPartner.email}\n` : '';
    return {
      sessionId: '',
      reply: `${matchedPartner.region === 'global' ? 'Global Partner' : 'India Distributor'} Details:\n${matchedPartner.location}\n${matchedPartner.company}\n${who}${email}Phone: ${matchedPartner.phone}`,
      stage: 'greeted',
      showSupportLinks: false,
    };
  }

  if (q.includes('dealer') || q.includes('distributor') || q.includes('india')) {
    const locs = partners
      .filter((p) => p.region === 'india')
      .map((p) => p.location)
      .join(', ');
    return {
      sessionId: '',
      reply: `India distributor locations available: ${locs}. Ask with a city name for exact contact details.`,
      stage: 'greeted',
      showSupportLinks: false,
    };
  }

  if (q.includes('partner') || q.includes('global')) {
    const locs = partners
      .filter((p) => p.region === 'global')
      .map((p) => p.location)
      .join(', ');
    return {
      sessionId: '',
      reply: `Global partner locations available: ${locs}. Ask with a location name for exact contact details.`,
      stage: 'greeted',
      showSupportLinks: false,
    };
  }

  if ((q.includes('latest') || q.includes('recent')) && (q.includes('news') || q.includes('blog') || q.includes('article'))) {
    const latest = articles
      .slice(0, 5)
      .map((a) => `- ${a.title} (${a.date})`)
      .join('\n');
    return { sessionId: '', reply: `Latest updates:\n${latest}`, stage: 'greeted', showSupportLinks: false };
  }

  if (q.includes('news') || q.includes('article') || q.includes('exhibition') || q.includes('expo')) {
    const matched = articles.find(
      (a) => q.includes(a.title.toLowerCase()) || (a.keywords ?? []).some((k) => q.includes(k.toLowerCase())),
    );
    if (matched) {
      return {
        sessionId: '',
        reply: `${matched.title}\nCategory: ${matched.category}\nAuthor: ${matched.author}\nDate: ${matched.date} | ${matched.read_time}\n\n${matched.summary}`,
        stage: 'greeted',
        showSupportLinks: false,
      };
    }
  }

  if ((q.includes('product') && q.includes('all')) || q.includes('product list')) {
    const list = products
      .slice(0, 12)
      .map((p) => `- ${p.name} (${p.item_code})`)
      .join('\n');
    return {
      sessionId: '',
      reply: `Sapcon Product List (${products.length} total, showing first 12):\n${list}`,
      stage: 'greeted',
      showSupportLinks: false,
    };
  }

  const matchedProduct = products.find((p) => {
    const name = p.name.toLowerCase();
    const token = name.split(':')[0].split('-')[0].trim();
    return q.includes(p.item_code.toLowerCase()) || q.includes(name) || (token.length >= 3 && q.includes(token));
  });
  if (matchedProduct) {
    return {
      sessionId: '',
      reply: `${matchedProduct.name}\nItem Code: ${matchedProduct.item_code}\nCategory: ${matchedProduct.product_type}\n\nFor full details, open the View All Products section or contact our sales team.`,
      stage: 'greeted',
      showSupportLinks: true,
    };
  }

  if (q.includes('industry') || q.includes('industries') || q.includes('application')) {
    return {
      sessionId: '',
      reply: `Key application industries (${industries.length} total) include:\n- ${industries
        .slice(0, 10)
        .map((i) => i.name)
        .join('\n- ')}`,
      stage: 'greeted',
      showSupportLinks: false,
    };
  }

  if (q.includes('r&d') || q.includes('research') || q.includes('development')) {
    const rnd = siteMap.get('rnd') as Partial<RnDDto> | undefined;
    if (rnd) {
      return {
        sessionId: '',
        reply: `R&D Overview:\n- Since: ${rnd.foundedYear ?? 1983}\n- Investment: ${rnd.annualInvestment ?? '10% of revenue'}\n- Team: ${rnd.teamSize ?? '15 members'}\n\n${rnd.summary ?? 'Sapcon R&D focuses on new product development, product upgrades, and quality/process improvements.'}`,
        stage: 'greeted',
        showSupportLinks: false,
      };
    }
    return {
      sessionId: '',
      reply:
        'R&D Overview:\n- Since: 1983\n- Investment: 10% of revenue\n- Team: 15 members\n\nSapcon R&D focuses on new product development, product upgrades, and quality/process improvements.',
      stage: 'greeted',
      showSupportLinks: false,
    };
  }

  if (q.includes('contact') || q.includes('phone') || q.includes('email') || q.includes('quote') || q.includes('price')) {
    return {
      sessionId: '',
      reply:
        'Phone: +91-731-4855999\nEmail: web@sapcon.in\nOffice: 131, Palshikar Colony, Indore, Madhya Pradesh 452007, India\n\nYou can also use the Get In Touch form on this page.',
      stage: 'greeted',
      showSupportLinks: true,
    };
  }

  return {
    sessionId: '',
    reply:
      'I can help with Sapcon details. Try asking like: "featured product specs", "R&D activities", "latest news", "dealer in Mumbai", or "product list".',
    stage: 'greeted',
    showSupportLinks: false,
  };
}

export function sendChatQuery(payload: {
  message: string;
  sessionId?: string;
  stage?: 'new' | 'greeted';
}): Promise<ChatApiResponse> {
  return withTimeout(
    sendChatQueryInner(payload),
    'The assistant service did not respond in time. Showing a local answer instead.',
    8000,
  );
}

async function sendChatQueryInner(payload: {
  message: string;
  sessionId?: string;
  stage?: 'new' | 'greeted';
}): Promise<ChatApiResponse> {
  const client = getClient();
  const message = payload.message.trim();
  const sessionId =
    payload.sessionId?.trim() ||
    `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const stage = payload.stage === 'greeted' ? 'greeted' : 'new';

  await client.from('chat_messages').insert({
    session_id: sessionId,
    role: 'user',
    text: message,
    show_support_links: false,
  });

  const replyResult = await buildSupabaseChatReply(message, stage);

  await client.from('chat_messages').insert({
    session_id: sessionId,
    role: 'bot',
    text: replyResult.reply,
    show_support_links: replyResult.showSupportLinks,
  });

  return {
    sessionId,
    reply: replyResult.reply,
    stage: replyResult.stage,
    showSupportLinks: replyResult.showSupportLinks,
  };
}

export function fetchChatHistory(
  sessionId: string,
): Promise<{ sessionId: string; messages: ChatHistoryMessage[] }> {
  return withTimeout(
    fetchChatHistoryInner(sessionId),
    'Chat history could not be loaded in time.',
    8000,
  );
}

async function fetchChatHistoryInner(
  sessionId: string,
): Promise<{ sessionId: string; messages: ChatHistoryMessage[] }> {
  const client = getClient();
  const { data, error } = await client
    .from('chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('id', { ascending: true });
  if (error) throw new Error(error.message);

  return {
    sessionId,
    messages: (data ?? []).map((r: Record<string, unknown>) => ({
      id: Number(r.id),
      sessionId: String(r.session_id),
      role: r.role === 'user' ? 'user' : 'bot',
      text: String(r.text),
      showSupportLinks: Boolean(r.show_support_links),
      createdAt: String(r.created_at),
    })),
  };
}

export function clearChatSession(
  sessionId: string,
): Promise<{ cleared: boolean; sessionId: string; deletedCount: number }> {
  return withTimeout(clearChatSessionInner(sessionId), 'Chat reset timed out.', 8000);
}

async function clearChatSessionInner(
  sessionId: string,
): Promise<{ cleared: boolean; sessionId: string; deletedCount: number }> {
  const client = getClient();
  const { data, error } = await client
    .from('chat_messages')
    .delete()
    .eq('session_id', sessionId)
    .select('id');
  if (error) throw new Error(error.message);
  return { cleared: true, sessionId, deletedCount: (data ?? []).length };
}

type ProductMetaOverride = {
  category?: string;
  application?: string;
  segment?: string;
  sensingType?: string;
  videoUrl?: string;
  datasheetUrl?: string;
  instructionManualUrl?: string;
  specs?: ProductSpec[];
};

function normalizeSpecs(raw: unknown): ProductSpec[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductSpec[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const label = String((item as { label?: unknown }).label ?? '').trim();
    const value = String((item as { value?: unknown }).value ?? '').trim();
    if (label || value) {
      out.push({ label, value });
    }
  }
  return out;
}

type ProductMetaMap = Record<string, ProductMetaOverride>;

function findProductMeta(metaMap: ProductMetaMap | null, key: string): ProductMetaOverride | undefined {
  if (!metaMap || !key) return undefined;
  const exact = metaMap[key];
  if (exact) return exact;
  const target = key.trim().toLowerCase();
  for (const [k, v] of Object.entries(metaMap)) {
    if (k.trim().toLowerCase() === target) return v;
  }
  return undefined;
}

function mapCatalogRow(r: Record<string, unknown>, meta?: ProductMetaOverride): CatalogProductDto {
  const itemCode = String(r.item_code);
  const name = String(r.name);
  const rawVideo = r.video_url ? String(r.video_url).trim() : meta?.videoUrl || '';
  const rawDatasheet = r.datasheet_url ? String(r.datasheet_url).trim() : meta?.datasheetUrl || '';
  const rawManual = r.instruction_manual_url
    ? String(r.instruction_manual_url).trim()
    : meta?.instructionManualUrl || '';
  const { application, segment, sensingType } = inferProductClassification({
    code: itemCode,
    name,
    productType: r.product_type,
    application: r.application || meta?.application,
    segment: r.segment || meta?.segment,
    sensingType: r.sensing_type || meta?.sensingType,
  });
  const dbSpecs = normalizeSpecs(r.specs);
  const specs = dbSpecs.length > 0 ? dbSpecs : normalizeSpecs(meta?.specs);
  return {
    itemCode,
    name,
    href: String(r.href),
    image: resolveMediaUrl(String(r.image ?? '')),
    productType: String(r.product_type),
    application,
    segment,
    sensingType,
    ...(rawVideo ? { videoUrl: resolveMediaUrl(rawVideo) } : {}),
    ...(rawDatasheet ? { datasheetUrl: resolveMediaUrl(rawDatasheet) } : {}),
    ...(rawManual ? { instructionManualUrl: resolveMediaUrl(rawManual) } : {}),
    ...(specs.length > 0 ? { specs } : {}),
  };
}

function mapHighlightedRow(r: Record<string, unknown>, meta?: ProductMetaOverride): HighlightedProductDto {
  const id = String(r.id);
  const name = String(r.name);
  const rawVideo = r.video_url ? String(r.video_url).trim() : meta?.videoUrl || '';
  const rawDatasheet = r.datasheet_url ? String(r.datasheet_url).trim() : meta?.datasheetUrl || '';
  const rawManual = r.instruction_manual_url
    ? String(r.instruction_manual_url).trim()
    : meta?.instructionManualUrl || '';
  const category = (r.category ? String(r.category).trim() : '') || meta?.category || '';
  const { application, segment, sensingType } = inferProductClassification({
    code: id,
    name,
    principle: r.principle,
    apps: r.apps,
    application: r.application || meta?.application,
    segment: r.segment || meta?.segment,
    sensingType: r.sensing_type || meta?.sensingType,
  });
  return {
    id,
    name,
    image: resolveMediaUrl(String(r.image ?? '')),
    tagline: String(r.tagline),
    highlight: String(r.highlight),
    desc: String(r.description),
    features: (r.features as string[]) ?? [],
    specs: normalizeSpecs(r.specs),
    apps: (r.apps as string[]) ?? [],
    principle: String(r.principle),
    certs: (r.certs as string[]) ?? [],
    ...(category ? { category } : {}),
    application,
    segment,
    sensingType,
    ...(rawVideo ? { videoUrl: resolveMediaUrl(rawVideo) } : {}),
    ...(rawDatasheet ? { datasheetUrl: resolveMediaUrl(rawDatasheet) } : {}),
    ...(rawManual ? { instructionManualUrl: resolveMediaUrl(rawManual) } : {}),
  };
}

export async function fetchProducts(query?: string): Promise<ProductsApiResponse> {
  const client = getClient();
  const [catalogRes, highlightedRes, metaMap] = await withTimeout(
    Promise.all([
      client.from('products').select('*').order('created_at', { ascending: false }),
      client.from('highlighted_products').select('*'),
      fetchSiteContent<ProductMetaMap>('product_media_meta').catch(() => null),
    ]),
  );

  if (catalogRes.error) {
    throw new Error('Unable to load products right now. Please try again.');
  }

  let catalog = (catalogRes.data ?? []).map((r) => {
    const row = r as Record<string, unknown>;
    return mapCatalogRow(row, findProductMeta(metaMap, String(row.item_code)));
  });

  if (query?.trim()) {
    const q = query.trim().toLowerCase();
    catalog = catalog.filter((p) =>
      [
        p.name,
        p.itemCode,
        p.productType,
        p.application,
        p.segment,
        p.sensingType,
        ...(p.specs ?? []).flatMap((s) => [s.label, s.value]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }

  const highlighted = highlightedRes.error
    ? []
    : (highlightedRes.data ?? []).map((r) => {
        const row = r as Record<string, unknown>;
        return mapHighlightedRow(row, findProductMeta(metaMap, String(row.id)));
      });

  return { highlighted, catalog };
}

export function fetchProductByCode(
  code: string,
  preferredKind?: 'catalog' | 'highlighted',
): Promise<
  | { kind: 'catalog'; product: CatalogProductDto }
  | { kind: 'highlighted'; product: HighlightedProductDto }
  | null
> {
  return withTimeout(fetchProductByCodeInner(code, preferredKind));
}

async function fetchProductByCodeInner(
  code: string,
  preferredKind?: 'catalog' | 'highlighted',
): Promise<
  | { kind: 'catalog'; product: CatalogProductDto }
  | { kind: 'highlighted'; product: HighlightedProductDto }
  | null
> {
  const client = getClient();
  const clean = code.trim();
  if (!clean) return null;

  const metaMap = await fetchSiteContent<ProductMetaMap>('product_media_meta').catch(() => null);

  const findCatalogRow = async (): Promise<Record<string, unknown> | null> => {
    const exactRes = await client.from('products').select('*').eq('item_code', clean).limit(1);
    if (exactRes.error) throw new Error(exactRes.error.message);
    if (exactRes.data && exactRes.data.length > 0) return exactRes.data[0] as Record<string, unknown>;

    if (clean.toUpperCase() !== clean) {
      const upperRes = await client
        .from('products')
        .select('*')
        .eq('item_code', clean.toUpperCase())
        .limit(1);
      if (upperRes.error) throw new Error(upperRes.error.message);
      if (upperRes.data && upperRes.data.length > 0) return upperRes.data[0] as Record<string, unknown>;
    }

    const escaped = clean.replace(/[\\%_]/g, '\\$&');
    const fallbackRes = await client.from('products').select('*').ilike('item_code', escaped).limit(5);
    if (fallbackRes.error) throw new Error(fallbackRes.error.message);
    const exactIgnoreCase = (fallbackRes.data ?? []).find(
      (r) => String((r as Record<string, unknown>).item_code).trim().toLowerCase() === clean.toLowerCase(),
    );
    return exactIgnoreCase ? (exactIgnoreCase as Record<string, unknown>) : null;
  };

  const findHighlightedRow = async (): Promise<Record<string, unknown> | null> => {
    const exactRes = await client
      .from('highlighted_products')
      .select('*')
      .eq('id', clean.toLowerCase())
      .limit(1);
    if (exactRes.error) throw new Error(exactRes.error.message);
    if (exactRes.data && exactRes.data.length > 0) return exactRes.data[0] as Record<string, unknown>;

    const escaped = clean.replace(/[\\%_]/g, '\\$&');
    const fallbackRes = await client.from('highlighted_products').select('*').ilike('id', escaped).limit(5);
    if (fallbackRes.error) throw new Error(fallbackRes.error.message);
    const exactIgnoreCase = (fallbackRes.data ?? []).find(
      (r) => String((r as Record<string, unknown>).id).trim().toLowerCase() === clean.toLowerCase(),
    );
    return exactIgnoreCase ? (exactIgnoreCase as Record<string, unknown>) : null;
  };

  if (preferredKind === 'highlighted') {
    const hl = await findHighlightedRow();
    if (hl) {
      return {
        kind: 'highlighted',
        product: mapHighlightedRow(hl, findProductMeta(metaMap, String(hl.id))),
      };
    }
  }

  const catalogRow = await findCatalogRow();
  if (catalogRow) {
    return {
      kind: 'catalog',
      product: mapCatalogRow(catalogRow, findProductMeta(metaMap, String(catalogRow.item_code))),
    };
  }

  const hlRow = await findHighlightedRow();
  if (hlRow) {
    return {
      kind: 'highlighted',
      product: mapHighlightedRow(hlRow, findProductMeta(metaMap, String(hlRow.id))),
    };
  }

  return null;
}

export function subscribeToProducts(onChange: () => void): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const client = supabase;
  const channel = client
    .channel('public-products-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
      onChange();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'highlighted_products' }, () => {
      onChange();
    })
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'site_content', filter: 'key=eq.featured_elixir' },
      () => {
        onChange();
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'site_content', filter: 'key=eq.product_media_meta' },
      () => {
        onChange();
      },
    )
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}

export async function fetchIndustries(query?: string): Promise<{ industries: IndustryDto[] }> {
  const client = getClient();
  const { data, error } = await client.from('industries').select('name, description, color, href').order('id');
  if (error) throw new Error(error.message);
  let industries = (data ?? []).map((r: Record<string, unknown>) => ({
    name: String(r.name),
    desc: String(r.description),
    color: String(r.color),
    href: String(r.href),
  }));
  if (query?.trim()) {
    const q = query.trim().toLowerCase();
    industries = industries.filter(
      (i) => i.name.toLowerCase().includes(q) || i.desc.toLowerCase().includes(q),
    );
  }
  return { industries };
}

async function fetchSiteContent<T>(key: string): Promise<T | null> {
  const client = getClient();
  const { data, error } = await client.from('site_content').select('data').eq('key', key).maybeSingle();
  if (error) return null;
  return (data?.data as T | undefined) ?? null;
}

export async function fetchFeaturedElixir(): Promise<FeaturedProductDto | null> {
  const data = await fetchSiteContent<FeaturedProductDto>('featured_elixir');
  if (!data) return null;
  return {
    ...data,
    image: resolveMediaUrl(data.image ?? ''),
    ...(data.videoUrl ? { videoUrl: resolveMediaUrl(data.videoUrl) } : {}),
    ...(data.datasheetUrl ? { datasheetUrl: resolveMediaUrl(data.datasheetUrl) } : {}),
    ...(data.instructionManualUrl
      ? { instructionManualUrl: resolveMediaUrl(data.instructionManualUrl) }
      : {}),
  };
}

export async function fetchHero(): Promise<HeroDto | null> {
  const data = await fetchSiteContent<HeroDto>('hero');
  if (!data) return null;
  return {
    ...data,
    backgroundImage: resolveMediaUrl(data.backgroundImage ?? ''),
    logoImage: resolveMediaUrl(data.logoImage ?? ''),
  };
}

export function subscribeToSiteMedia(
  onChange: () => void,
  tables: Array<'site_content' | 'media_assets' | 'clients'> = ['site_content', 'media_assets', 'clients'],
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const client = supabase;
  const channelName = `site-media-${tables.join('-')}-${Math.random().toString(36).slice(2, 8)}`;
  let channel = client.channel(channelName);
  for (const table of tables) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
      onChange();
    });
  }
  channel.subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}

export async function fetchStats(): Promise<{ stats: StatDto[] }> {
  const data = await fetchSiteContent<StatDto[]>('stats');
  return { stats: data ?? [] };
}

export async function fetchRnD(): Promise<RnDDto> {
  const data = await fetchSiteContent<RnDDto>('rnd');
  if (!data) throw new Error('R&D data not found');
  return data;
}

export async function fetchTeam(): Promise<{ team: TeamMemberDto[] }> {
  const data = await fetchSiteContent<TeamMemberDto[]>('team');
  const team = (data ?? []).map((m) => ({
    ...m,
    image: resolveMediaUrl(m.image ?? ''),
  }));
  return { team };
}

export async function fetchAbout(): Promise<AboutDto> {
  const client = getClient();
  const [siteData, mediaRes] = await Promise.all([
    fetchSiteContent<AboutDto>('about'),
    client.from('media_assets').select('id, src').eq('collection', 'facility').order('id', { ascending: false }),
  ]);

  const images = (mediaRes.data ?? []).map((r: Record<string, unknown>) => ({
    id: Number(r.id),
    src: resolveMediaUrl(String(r.src)),
  }));

  if (!siteData && images.length === 0) {
    throw new Error('About data not found');
  }

  return {
    pillars: siteData?.pillars ?? [],
    images:
      images.length > 0
        ? images
        : (siteData?.images ?? []).map((img) => ({ ...img, src: resolveMediaUrl(img.src) })),
  };
}

export async function fetchGallery(): Promise<GalleryDto> {
  const client = getClient();
  const [siteData, mediaRes] = await Promise.all([
    fetchSiteContent<GalleryDto>('gallery'),
    client
      .from('media_assets')
      .select('id, collection, src')
      .in('collection', ['installations', 'stalls', 'plant_videos'])
      .order('id', { ascending: false }),
  ]);

  const rows = (mediaRes.data ?? []) as Array<{ id: number; collection: string; src: string }>;
  const installations = rows
    .filter((r) => r.collection === 'installations')
    .map((r) => ({ id: Number(r.id), src: resolveMediaUrl(String(r.src)) }));
  const stalls = rows
    .filter((r) => r.collection === 'stalls')
    .map((r) => ({ id: Number(r.id), src: resolveMediaUrl(String(r.src)) }));
  const videos = rows
    .filter((r) => r.collection === 'plant_videos')
    .map((r) => ({ id: Number(r.id), src: resolveMediaUrl(String(r.src)) }));

  if (!siteData && rows.length === 0) {
    throw new Error('Gallery data not found');
  }

  return {
    installations:
      installations.length > 0
        ? installations
        : (siteData?.installations ?? []).map((i) => ({ ...i, src: resolveMediaUrl(i.src) })),
    stalls:
      stalls.length > 0
        ? stalls
        : (siteData?.stalls ?? []).map((i) => ({ ...i, src: resolveMediaUrl(i.src) })),
    videos:
      videos.length > 0
        ? videos
        : (siteData?.videos ?? []).map((i) => ({ ...i, src: resolveMediaUrl(i.src) })),
  };
}

export async function fetchClients(
  category?: string,
  query?: string,
): Promise<{ clients: ClientDto[]; categories: string[]; total: number }> {
  const client = getClient();
  const { data, error } = await client.from('clients').select('id, name, category, logo_url').order('id');
  if (error) throw new Error(error.message);

  const all = (data ?? []).map((r: Record<string, unknown>) => ({
    id: Number(r.id),
    name: String(r.name),
    category: String(r.category),
    logoUrl: resolveMediaUrl(String(r.logo_url ?? '')),
  }));

  const categories = Array.from(new Set(all.map((c) => c.category)));
  let clients = all;
  if (category?.trim() && category.trim().toLowerCase() !== 'all') {
    const cat = category.trim().toLowerCase();
    clients = clients.filter((c) => c.category.toLowerCase() === cat);
  }
  if (query?.trim()) {
    const q = query.trim().toLowerCase();
    clients = clients.filter(
      (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q),
    );
  }
  return { clients, categories, total: clients.length };
}
