import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Send } from 'lucide-react';
import { savePlanDraft, sendFinalLetter } from '../services/invitationService';
import type { Invitation, Plan, PlanFormValues } from '../types';
import { DigitalLetter } from './DigitalLetter';

interface PlanningFormProps {
  user: User;
  invitation: Invitation;
  existingPlan: Plan | null;
  onSentSuccess: () => void;
}

const EMPTY_VALUES: PlanFormValues = {
  date: '',
  time: '',
  restaurant: '',
  address: '',
  meetingPoint: '',
  personalMessage: '',
};

export const PlanningForm: React.FC<PlanningFormProps> = ({
  user,
  invitation,
  existingPlan,
  onSentSuccess,
}) => {
  const [values, setValues] = useState<PlanFormValues>(EMPTY_VALUES);
  const [previewMode, setPreviewMode] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (existingPlan) {
      setValues({
        date: existingPlan.date,
        time: existingPlan.time,
        restaurant: existingPlan.restaurant,
        address: existingPlan.address,
        meetingPoint: existingPlan.meetingPoint,
        personalMessage: existingPlan.personalMessage,
      });
    }
  }, [existingPlan]);

  if (invitation.status !== 'accepted') {
    return null;
  }

  if (existingPlan?.status === 'sent' || invitation.planSent) {
    return (
      <div className="max-w-lg mx-auto py-4 space-y-5">
        <div className="rounded-2xl bg-[#B9D9F5]/35 border border-[#29252E]/10 px-5 py-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#29252E] shrink-0" />
          <div>
            <p className="text-sm font-medium text-[#29252E]">Invitación enviada</p>
            <p className="text-xs text-[#29252E]/65">
              {invitation.invitedName || 'Tu invitada'} ya puede consultar esta carta en su teléfono.
            </p>
          </div>
        </div>
        {existingPlan && (
          <DigitalLetter data={existingPlan} sentAt={existingPlan.sentAt} isSent />
        )}
      </div>
    );
  }

  const updateField = (field: keyof PlanFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (validationError) setValidationError(null);
  };

  const validateAll = (): boolean => {
    if (
      !values.date.trim() ||
      !values.time.trim() ||
      !values.restaurant.trim() ||
      !values.address.trim() ||
      !values.meetingPoint.trim() ||
      !values.personalMessage.trim()
    ) {
      setValidationError('Por favor completa todos los campos para generar la invitación.');
      return false;
    }
    return true;
  };

  const handleGeneratePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAll()) return;

    setSaving(true);
    setValidationError(null);
    try {
      await savePlanDraft(user, invitation.invitationId, values, existingPlan);
      setPreviewMode(true);
    } catch {
      setValidationError('No se pudo guardar el borrador de planificación.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmSend = async () => {
    if (!validateAll()) return;
    setSending(true);
    setValidationError(null);
    try {
      await sendFinalLetter(user, invitation, values, existingPlan);
      onSentSuccess();
    } catch {
      setValidationError('No se pudo enviar la invitación final. Intenta nuevamente.');
    } finally {
      setSending(false);
    }
  };

  if (previewMode) {
    return (
      <div className="max-w-lg mx-auto py-2 space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setPreviewMode(false)}
            className="inline-flex items-center gap-1.5 text-sm text-[#29252E]/75 hover:text-[#29252E] py-2 min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Editar detalles</span>
          </button>
          <span className="text-xs text-[#29252E]/55">Borrador guardado</span>
        </div>

        <DigitalLetter data={values} isPreview />

        {validationError && (
          <p className="text-xs text-rose-700 text-center">{validationError}</p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            disabled={sending}
            onClick={() => setPreviewMode(false)}
            className="flex-1 py-3.5 rounded-2xl border border-[#29252E]/15 bg-white/70 text-sm font-medium text-[#29252E] hover:bg-white transition min-h-[48px]"
          >
            Volver a editar
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => void handleConfirmSend()}
            className="flex-1 py-3.5 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition inline-flex items-center justify-center gap-2 min-h-[48px]"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Enviando invitación…' : 'Confirmar y enviar'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="max-w-lg mx-auto py-2">
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#29252E]/50 mb-1">
            Invitación aceptada
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#29252E]">
            Organizar el encuentro
          </h1>
          <p className="mt-1.5 text-sm text-[#29252E]/65">
            Define la hora y el lugar para hablar con calma y envíale la invitación a{' '}
            {invitation.invitedName || 'ella'}.
          </p>
        </div>
        {existingPlan && (
          <button
            type="button"
            onClick={() => {
              setValues(EMPTY_VALUES);
              setValidationError(null);
            }}
            className="text-xs text-[#29252E]/60 hover:text-[#29252E] underline underline-offset-4 py-1 shrink-0"
          >
            Limpiar campos
          </button>
        )}
      </div>

      <form onSubmit={(e) => void handleGeneratePreview(e)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <label htmlFor="plan-date" className="block text-xs font-medium text-[#29252E]/75 mb-1.5">
              1. Fecha de la salida
            </label>
            <input
              id="plan-date"
              type="date"
              value={values.date}
              onChange={(e) => updateField('date', e.target.value)}
              className="w-full min-w-0 max-w-full rounded-2xl bg-white/80 border border-[#29252E]/12 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
              required
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="plan-time" className="block text-xs font-medium text-[#29252E]/75 mb-1.5">
              2. Hora de la salida
            </label>
            <input
              id="plan-time"
              type="time"
              value={values.time}
              onChange={(e) => updateField('time', e.target.value)}
              className="w-full min-w-0 max-w-full rounded-2xl bg-white/80 border border-[#29252E]/12 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="plan-restaurant"
            className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
          >
            3. Lugar o cafetería para conversar
          </label>
          <input
            id="plan-restaurant"
            type="text"
            maxLength={120}
            value={values.restaurant}
            onChange={(e) => updateField('restaurant', e.target.value)}
            placeholder="Ej. Café tranquilo del parque"
            className="w-full min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/12 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
            required
          />
        </div>

        <div>
          <label
            htmlFor="plan-address"
            className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
          >
            4. Dirección del lugar
          </label>
          <input
            id="plan-address"
            type="text"
            maxLength={200}
            value={values.address}
            onChange={(e) => updateField('address', e.target.value)}
            placeholder="Calle, número y colonia"
            className="w-full min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/12 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
            required
          />
        </div>

        <div>
          <label
            htmlFor="plan-meeting"
            className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
          >
            5. Punto de encuentro o si paso por ti
          </label>
          <input
            id="plan-meeting"
            type="text"
            maxLength={200}
            value={values.meetingPoint}
            onChange={(e) => updateField('meetingPoint', e.target.value)}
            placeholder="Ej. Nos vemos ahí directo / Paso por ti si prefieres"
            className="w-full min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/12 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
            required
          />
        </div>

        <div>
          <label
            htmlFor="plan-message"
            className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
          >
            6. Mensaje personal
          </label>
          <textarea
            id="plan-message"
            rows={4}
            maxLength={1000}
            value={values.personalMessage}
            onChange={(e) => updateField('personalMessage', e.target.value)}
            placeholder="Escribe con calma y sinceridad para acompañar esta invitación..."
            className="w-full min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/12 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40 resize-none"
            required
          />
        </div>

        {validationError && <p className="text-xs text-rose-700">{validationError}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full py-4 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold tracking-wide hover:brightness-95 transition min-h-[52px]"
        >
          {saving ? 'Preparando vista previa…' : 'GENERAR INVITACIÓN'}
        </button>
      </form>
    </section>
  );
};
