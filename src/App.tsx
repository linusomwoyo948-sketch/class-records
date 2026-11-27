import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './supabase';
import {
    BookOpen,
    CalendarDays,
    Hash,
    Loader2,
    MapPin,
    Pencil,
    Plus,
    Search,
    Trash2,
    User,
    X,
} from 'lucide-react';

type ClassFields = {
    lecturer: string;
    unitName: string;
    unitCode: string;
    year: string;
    semester: string;
    venue: string;
};

type ClassRecord = ClassFields & {
    id: string;
    createdAt: number;
    updatedAt: number;
};

type ClassRow = {
    id: string;
    lecturer: string;
    unit_name: string;
    unit_code: string;
    year: string;
    semester: string;
    venue: string;
    created_at: string;
    updated_at: string;
};

const COLUMNS = 'id, lecturer, unit_name, unit_code, year, semester, venue, created_at, updated_at';

function fromRow(row: ClassRow): ClassRecord {
    return {
        id: row.id,
        lecturer: row.lecturer,
        unitName: row.unit_name,
        unitCode: row.unit_code,
        year: row.year,
        semester: row.semester,
        venue: row.venue,
        createdAt: Date.parse(row.created_at),
        updatedAt: Date.parse(row.updated_at),
    };
}

function toRow(form: ClassFields) {
    const clean = (v: string) => v.trim().replace(/\s+/g, ' ');
    return {
        lecturer: clean(form.lecturer),
        unit_name: clean(form.unitName),
        unit_code: clean(form.unitCode).toUpperCase(),
        year: clean(form.year),
        semester: clean(form.semester),
        venue: clean(form.venue),
    };
}

type FieldErrors = Partial<Record<keyof ClassFields, string>>;

const EMPTY_FORM: ClassFields = {
    lecturer: '',
    unitName: '',
    unitCode: '',
    year: '',
    semester: '',
    venue: '',
};

const LABELS: Record<keyof ClassFields, string> = {
    lecturer: 'Lecturer name',
    unitName: 'Unit name',
    unitCode: 'Unit code',
    year: 'Year',
    semester: 'Semester',
    venue: 'Venue',
};

const YEAR_SUGGESTIONS = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];
const SEMESTERS = ['Semester 1', 'Semester 2', 'Semester 3'];

function errorMessage(err: unknown, fallback: string): string {
    console.error(err);
    if (!navigator.onLine) {
        return 'You appear to be offline. Check your internet connection and try again.';
    }
    const msg = (err as { message?: unknown })?.message;
    if (typeof msg === 'string' && /fetch|network|load failed/i.test(msg)) {
        return 'Could not reach the database. Check your internet connection and try again.';
    }
    return fallback;
}

function validate(form: ClassFields): FieldErrors {
    const errors: FieldErrors = {};
    for (const key of Object.keys(LABELS) as Array<keyof ClassFields>) {
        if (!form[key].trim()) {
            errors[key] = LABELS[key] + ' is required';
        }
    }
    return errors;
}

function formatDate(ms: number): string {
    if (!ms) {
        return '';
    }
    return new Date(ms).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function App() {
    const [records, setRecords] = useState<ClassRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    const [form, setForm] = useState<ClassFields>(EMPTY_FORM);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [notice, setNotice] = useState('');

    const [query, setQuery] = useState('');
    const [yearFilter, setYearFilter] = useState('');
    const [semesterFilter, setSemesterFilter] = useState('');

    const [pendingDelete, setPendingDelete] = useState<ClassRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    async function loadRecords() {
        setLoading(true);
        setLoadError('');
        try {
            const { data, error } = await supabase
                .from('class_records')
                .select(COLUMNS)
                .order('created_at', { ascending: false })
                .limit(2000);
            if (error) {
                throw error;
            }
            setRecords(((data ?? []) as ClassRow[]).map(fromRow));
        } catch (err) {
            setLoadError(errorMessage(err, 'Could not load saved classes. Please try again.'));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadRecords();
    }, []);

    useEffect(() => {
        if (!notice) {
            return;
        }
        const t = setTimeout(() => setNotice(''), 3000);
        return () => clearTimeout(t);
    }, [notice]);

    function updateField(key: keyof ClassFields, value: string) {
        setForm((prev) => ({ ...prev, [key]: value }));
        if (fieldErrors[key]) {
            setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
        }
    }

    function resetForm() {
        setForm(EMPTY_FORM);
        setEditingId(null);
        setFieldErrors({});
        setSaveError('');
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setSaveError('');
        const errors = validate(form);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }
        setSaving(true);
        try {
            if (editingId) {
                const { data, error } = await supabase
                    .from('class_records')
                    .update(toRow(form))
                    .eq('id', editingId)
                    .select(COLUMNS)
                    .single();
                if (error) {
                    throw error;
                }
                const item = fromRow(data as ClassRow);
                setRecords((prev) => prev.map((r) => (r.id === editingId ? item : r)));
                setNotice('Class updated');
            } else {
                const { data, error } = await supabase
                    .from('class_records')
                    .insert(toRow(form))
                    .select(COLUMNS)
                    .single();
                if (error) {
                    throw error;
                }
                const item = fromRow(data as ClassRow);
                setRecords((prev) => [item, ...prev]);
                setNotice('Class saved');
            }
            resetForm();
        } catch (err) {
            setSaveError(errorMessage(err, 'Could not save the class. Please try again.'));
        } finally {
            setSaving(false);
        }
    }

    function startEdit(record: ClassRecord) {
        setEditingId(record.id);
        setForm({
            lecturer: record.lecturer,
            unitName: record.unitName,
            unitCode: record.unitCode,
            year: record.year,
            semester: record.semester,
            venue: record.venue,
        });
        setFieldErrors({});
        setSaveError('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async function confirmDelete() {
        if (!pendingDelete) {
            return;
        }
        setDeleting(true);
        setDeleteError('');
        try {
            const { error } = await supabase.from('class_records').delete().eq('id', pendingDelete.id);
            if (error) {
                throw error;
            }
            const removedId = pendingDelete.id;
            setRecords((prev) => prev.filter((r) => r.id !== removedId));
            if (editingId === removedId) {
                resetForm();
            }
            setPendingDelete(null);
            setNotice('Class deleted');
        } catch (err) {
            setDeleteError(errorMessage(err, 'Could not delete the class. Please try again.'));
        } finally {
            setDeleting(false);
        }
    }

    const yearOptions = useMemo(() => {
        return Array.from(new Set(records.map((r) => r.year))).sort();
    }, [records]);

    const semesterOptions = useMemo(() => {
        return Array.from(new Set(records.map((r) => r.semester))).sort();
    }, [records]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return records.filter((r) => {
            if (yearFilter && r.year !== yearFilter) {
                return false;
            }
            if (semesterFilter && r.semester !== semesterFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return [r.lecturer, r.unitName, r.unitCode, r.venue, r.year, r.semester]
                .join(' ')
                .toLowerCase()
                .includes(q);
        });
    }, [records, query, yearFilter, semesterFilter]);

    const inputClass = (key: keyof ClassFields) =>
        'w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 focus:ring-indigo-500 ' +
        (fieldErrors[key] ? 'border-red-400' : 'border-slate-300');

    function renderError(key: keyof ClassFields) {
        if (!fieldErrors[key]) {
            return null;
        }
        return <p className="mt-1 text-xs text-red-600">{fieldErrors[key]}</p>;
    }

    return (
        <div
            className="min-h-screen bg-slate-50 bg-fixed"
            style={{ backgroundImage: "url('/pattern.svg')", backgroundSize: '240px 240px' }}
        >
            <header
                className="relative overflow-hidden bg-indigo-900 bg-cover bg-center text-white"
                style={{ backgroundImage: "url('/hero.svg')" }}
            >
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-950/85 via-indigo-950/50 to-indigo-950/10" />
                <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-white/15 p-2.5 ring-1 ring-white/25 backdrop-blur-sm">
                            <BookOpen className="h-8 w-8" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight drop-shadow sm:text-4xl">Class Records</h1>
                            <p className="mt-1 max-w-xl text-sm text-indigo-100 sm:text-base">
                                Record each lecturer, unit, year, semester and venue, then find them again whenever you need.
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            <main className="relative mx-auto -mt-6 grid max-w-6xl gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[380px_1fr]">
                <section className="h-fit rounded-2xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-indigo-900/5 backdrop-blur lg:sticky lg:top-6">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-slate-900">
                            {editingId ? 'Edit class' : 'Add a class'}
                        </h2>
                        {editingId && (
                            <button
                                type="button"
                                onClick={resetForm}
                                className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" /> Cancel edit
                            </button>
                        )}
                    </div>

                    <form onSubmit={handleSubmit} noValidate className="space-y-4">
                        <div>
                            <label htmlFor="lecturer" className="mb-1 block text-sm font-medium text-slate-700">
                                Lecturer name
                            </label>
                            <input
                                id="lecturer"
                                className={inputClass('lecturer')}
                                placeholder="e.g. Dr. Jane Wanjiru"
                                value={form.lecturer}
                                onChange={(e) => updateField('lecturer', e.target.value)}
                            />
                            {renderError('lecturer')}
                        </div>

                        <div>
                            <label htmlFor="unitName" className="mb-1 block text-sm font-medium text-slate-700">
                                Unit name
                            </label>
                            <input
                                id="unitName"
                                className={inputClass('unitName')}
                                placeholder="e.g. Research Methods"
                                value={form.unitName}
                                onChange={(e) => updateField('unitName', e.target.value)}
                            />
                            {renderError('unitName')}
                        </div>

                        <div>
                            <label htmlFor="unitCode" className="mb-1 block text-sm font-medium text-slate-700">
                                Unit code
                            </label>
                            <input
                                id="unitCode"
                                className={inputClass('unitCode') + ' uppercase'}
                                placeholder="e.g. RSM 301"
                                value={form.unitCode}
                                onChange={(e) => updateField('unitCode', e.target.value)}
                            />
                            {renderError('unitCode')}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="year" className="mb-1 block text-sm font-medium text-slate-700">
                                    Year
                                </label>
                                <input
                                    id="year"
                                    list="year-suggestions"
                                    className={inputClass('year')}
                                    placeholder="e.g. Year 3"
                                    value={form.year}
                                    onChange={(e) => updateField('year', e.target.value)}
                                />
                                <datalist id="year-suggestions">
                                    {YEAR_SUGGESTIONS.map((y) => (
                                        <option key={y} value={y} />
                                    ))}
                                </datalist>
                                {renderError('year')}
                            </div>

                            <div>
                                <label htmlFor="semester" className="mb-1 block text-sm font-medium text-slate-700">
                                    Semester
                                </label>
                                <select
                                    id="semester"
                                    className={inputClass('semester')}
                                    value={form.semester}
                                    onChange={(e) => updateField('semester', e.target.value)}
                                >
                                    <option value="">Select</option>
                                    {SEMESTERS.map((s) => (
                                        <option key={s} value={s}>
                                            {s}
                                        </option>
                                    ))}
                                </select>
                                {renderError('semester')}
                            </div>
                        </div>

                        <div>
                            <label htmlFor="venue" className="mb-1 block text-sm font-medium text-slate-700">
                                Venue
                            </label>
                            <input
                                id="venue"
                                className={inputClass('venue')}
                                placeholder="e.g. Lecture Theatre 4"
                                value={form.venue}
                                onChange={(e) => updateField('venue', e.target.value)}
                            />
                            {renderError('venue')}
                        </div>

                        {saveError && (
                            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                {saveError}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={saving}
                            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                        >
                            {saving ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : editingId ? (
                                <Pencil className="h-4 w-4" />
                            ) : (
                                <Plus className="h-4 w-4" />
                            )}
                            {editingId ? 'Update class' : 'Save class'}
                        </button>
                    </form>
                </section>

                <section>
                    <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-white/80 px-4 py-3 shadow-sm backdrop-blur sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <h2 className="text-lg font-semibold text-slate-900">Saved classes</h2>
                            <p className="text-sm text-slate-500">
                                {records.length} {records.length === 1 ? 'record' : 'records'} saved
                                {filtered.length !== records.length ? ', ' + filtered.length + ' shown' : ''}
                            </p>
                        </div>
                    </div>

                    <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                aria-label="Search classes"
                                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                placeholder="Search lecturer, unit, code or venue"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                            />
                        </div>
                        <select
                            aria-label="Filter by year"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                            value={yearFilter}
                            onChange={(e) => setYearFilter(e.target.value)}
                        >
                            <option value="">All years</option>
                            {yearOptions.map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Filter by semester"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                            value={semesterFilter}
                            onChange={(e) => setSemesterFilter(e.target.value)}
                        >
                            <option value="">All semesters</option>
                            {semesterOptions.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
                            <Loader2 className="h-4 w-4 animate-spin" /> Loading saved classes
                        </div>
                    ) : loadError ? (
                        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                            <p>{loadError}</p>
                            <button
                                type="button"
                                onClick={loadRecords}
                                className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-white hover:bg-red-700"
                            >
                                Try again
                            </button>
                        </div>
                    ) : records.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/90 p-10 text-center text-sm text-slate-500">
                            No classes saved yet. Use the form to add your first class.
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                            No classes match your search.
                        </div>
                    ) : (
                        <ul className="grid gap-4 md:grid-cols-2">
                            {filtered.map((r) => (
                                <li
                                    key={r.id}
                                    className={
                                        'rounded-2xl border bg-white/95 p-4 shadow-md shadow-indigo-900/5 backdrop-blur transition hover:-translate-y-0.5 hover:shadow-lg ' +
                                        (editingId === r.id ? 'border-indigo-400 ring-2 ring-indigo-100' : 'border-slate-200')
                                    }
                                >
                                    <div className="mb-3 flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                                                <Hash className="h-3 w-3" />
                                                {r.unitCode}
                                            </span>
                                            <h3 className="mt-1.5 break-words text-base font-semibold text-slate-900">
                                                {r.unitName}
                                            </h3>
                                        </div>
                                        <div className="flex shrink-0 gap-1">
                                            <button
                                                type="button"
                                                onClick={() => startEdit(r)}
                                                aria-label={'Edit ' + r.unitName}
                                                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                            >
                                                <Pencil className="h-3.5 w-3.5" /> Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setDeleteError('');
                                                    setPendingDelete(r);
                                                }}
                                                aria-label={'Delete ' + r.unitName}
                                                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" /> Delete
                                            </button>
                                        </div>
                                    </div>
                                    <dl className="space-y-1.5 text-sm text-slate-700">
                                        <div className="flex items-center gap-2">
                                            <User className="h-4 w-4 shrink-0 text-slate-400" />
                                            <dt className="sr-only">Lecturer</dt>
                                            <dd className="break-words">{r.lecturer}</dd>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
                                            <dt className="sr-only">Year and semester</dt>
                                            <dd>
                                                {r.year}, {r.semester}
                                            </dd>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                                            <dt className="sr-only">Venue</dt>
                                            <dd className="break-words">{r.venue}</dd>
                                        </div>
                                    </dl>
                                    <p className="mt-3 text-xs text-slate-400">Added {formatDate(r.createdAt)}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </main>

            {notice && (
                <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
                    {notice}
                </div>
            )}

            {pendingDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
                        <h3 className="text-lg font-semibold text-slate-900">Delete this class?</h3>
                        <p className="mt-2 text-sm text-slate-600">
                            {pendingDelete.unitCode} {pendingDelete.unitName} with {pendingDelete.lecturer} will be removed
                            permanently.
                        </p>
                        {deleteError && (
                            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                                {deleteError}
                            </p>
                        )}
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setPendingDelete(null)}
                                disabled={deleting}
                                className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmDelete}
                                disabled={deleting}
                                className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                            >
                                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                                Yes, delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default App;
