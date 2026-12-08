"use client";

import { saveInsurance, updateInsurance, getInsuranceById } from "@/api/insuranceApi";
import { useForm, SubmitHandler, FieldErrors, Path } from "react-hook-form";
import { deleteImageByPublicUrl, resolveImageUrl, uploadImageToSupabase } from "@/lib/imageUpload";
import ImageViewModal from "@/components/ui/ImageViewModal";
import { alertMissingFields, extractApiErrorMessage } from "@/lib/formFeedback";
import { toCalendarDate, todayCalendarDate, notPastDateRule } from "@/lib/calendarDate";
import { isValidPhoneNumber, normalizePhoneNumber, PHONE_VALIDATION_MESSAGE } from "@/lib/phone";
import { InsurancePayload } from "@/lib/types";
import { useRouter } from "next/navigation";
import { setSuccessMessage } from "@/lib/successMessage";
import { useEffect, useState } from "react";
import { UnsavedChangesProps, useUnsavedChanges } from "./useUnsavedChanges";

interface InsuranceFormProps extends UnsavedChangesProps {
  propertyId: number;
  documentId?: number; // edit this insurance; without it the form creates a new one
  isReadOnly?: boolean;
}

interface FormData {
  name: string;
  phone: string;
  email: string;
  insuredProperty: string;
  insuranceARM: boolean;
  insuranceASE: boolean;
  team: boolean;
  content: boolean;
  values: boolean;
  insuranceDate?: string;
  insuranceImage?: string;
  AnualFormDate?: string;
  AnualFormImage?: string;
  observations: string;
}

// Fields copied from GET /insurance/:id into the form (dates are formatted apart).
const LOADED_FIELDS: (keyof FormData)[] = [
  "name",
  "phone",
  "email",
  "insuredProperty",
  "insuranceARM",
  "insuranceASE",
  "team",
  "content",
  "values",
  "insuranceImage",
  "AnualFormImage",
  "observations",
];

// Explicit field list, so nothing loaded into the form (id, property,
// timestamps) is echoed back: the Update DTO rejects unknown keys with 400.
const buildInsurancePayload = (data: FormData): InsurancePayload => ({
  name: data.name,
  phone: normalizePhoneNumber(String(data.phone ?? "")),
  email: data.email,
  insuredProperty: data.insuredProperty,
  insuranceARM: Boolean(data.insuranceARM),
  insuranceASE: Boolean(data.insuranceASE),
  team: Boolean(data.team),
  content: Boolean(data.content),
  values: Boolean(data.values),
  insuranceImage: data.insuranceImage,
  insuranceDate: data.insuranceDate?.trim() || undefined,
  AnualFormImage: data.AnualFormImage,
  AnualFormDate: data.AnualFormDate?.trim() || undefined,
  observations: data.observations ?? "",
});

const InsuranceForm = ({ propertyId, documentId, isReadOnly = false, onDirtyChange, saveRef }: InsuranceFormProps) => {
  const router = useRouter();
  // On create, the insurance/annual-form dates can't be in the past; on edit, old records stay editable.
  const isCreate = !documentId;
  const { register, handleSubmit, setValue, getValues, reset, formState: { errors, isDirty } } = useForm<FormData>();
  const [loading, setLoading] = useState(false);
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>({});
  const { markFilesChanged, clearFilesChanged } = useUnsavedChanges({
    isDirty,
    isReadOnly,
    onDirtyChange,
    saveRef,
    save: () => submitWithoutRedirect(),
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, fieldName: string) => {
    const file = e.target.files?.[0];
    if (isReadOnly) return;
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const preview = reader.result as string;
        setImagePreviews((prev) => ({ ...prev, [fieldName]: preview }));

        const url = await uploadImageToSupabase(file, `insurance/property-${propertyId}`);
        if (url) {
          setValue(fieldName as Path<FormData>, url);
          markFilesChanged();
        } else {
          alert("No se pudo subir la imagen. Verifica que el bucket 'documents' exista y tenga acceso permitido.");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = async (fieldName: keyof FormData) => {
    const currentUrl = getValues(fieldName as Path<FormData>) as string | undefined;

    if (currentUrl) {
      const deleted = await deleteImageByPublicUrl(currentUrl);
      if (!deleted) {
        alert("No se pudo eliminar la imagen en Supabase.");
        return;
      }
    }

    setValue(fieldName as Path<FormData>, "");
    markFilesChanged();
    setImagePreviews((prev) => ({ ...prev, [fieldName]: "" }));
  };

  const renderImagePreviewActions = (fieldName: keyof FormData, imageName: string) => {
    const imageUrl = resolveImageUrl(imagePreviews[fieldName as string]);
    if (!imageUrl) return null;

    return (
      <div className="doc-preview-card">
        <img src={imageUrl} alt="Preview" className="h-auto w-40 rounded border border-gray-600" />
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() => handleRemoveImage(fieldName)}
          className="inline-flex items-center justify-center rounded bg-red-600 px-3 py-2 text-white hover:bg-red-700"
          title="Eliminar imagen"
        >
          <span aria-hidden="true">🗑</span>
        </button>
        <ImageViewModal imageUrl={imageUrl} imageName={imageName} />
      </div>
    );
  };

  useEffect(() => {
    reset({} as FormData);
    setImagePreviews({});

    // Without documentId the form stays empty: it creates a new insurance.
    if (!documentId) return;
    let cancelled = false;

    const loadInsurance = async () => {
      try {
        const insurance: Partial<FormData> | undefined = await getInsuranceById(documentId);
        if (cancelled || !insurance) return;

        LOADED_FIELDS.forEach((field) => {
          if (insurance[field] !== undefined && insurance[field] !== null) {
            setValue(field, field === "phone" ? String(insurance[field]) : insurance[field]);
          }
        });

        setValue("insuranceDate", toCalendarDate(insurance.insuranceDate));
        setValue("AnualFormDate", toCalendarDate(insurance.AnualFormDate));

        setImagePreviews({
          insuranceImage: resolveImageUrl(insurance.insuranceImage) || "",
          AnualFormImage: resolveImageUrl(insurance.AnualFormImage) || "",
        });
        // The loaded insurance is the baseline for "unsaved changes", not the empty form (#77).
        reset(getValues());
      } catch (error) {
        if (cancelled) return;
        console.error("Error loading insurance:", error);
        alert(`No se pudo cargar el seguro #${documentId}: ${extractApiErrorMessage(error)}`);
      }
    };

    loadInsurance();
    return () => {
      cancelled = true;
    };
  }, [documentId, getValues, reset, setValue]);

  // Returns true when the API accepted the insurance; the caller decides where to go next (#77).
  const saveDocument = async (data: FormData): Promise<boolean> => {
    try {
      if (!propertyId) {
        alert("No hay propiedad seleccionada. Volve a la lista y elegi una propiedad primero.");
        return false;
      }

      setLoading(true);
      const payload = buildInsurancePayload(data);
      if (documentId) {
        await updateInsurance(documentId, payload);
      } else {
        await saveInsurance({ ...payload, propertyId });
      }
      setSuccessMessage(documentId ? "Póliza de seguros actualizada correctamente" : "Póliza de seguros creada correctamente");
      reset(getValues());
      clearFilesChanged();
      return true;
    } catch (error) {
      console.error("Error saving insurance:", error);
      alert(`Error al guardar la póliza de seguros: ${extractApiErrorMessage(error)}`);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const onSubmit: SubmitHandler<FormData> = async (data) => {
    if (await saveDocument(data)) router.push(`/property/details?id=${propertyId}`);
  };

  const onInvalid = (formErrors: FieldErrors<FormData>) => {
    const labels: Record<string, string> = {
      name: "Nombre completo",
      phone: "Telefono",
      email: "E-mail",
      insuredProperty: "Bien asegurado",
      insuranceDate: "Fecha del seguro",
      AnualFormDate: "Fecha del formulario anual",
    };

    alertMissingFields(formErrors as Record<string, unknown>, labels);
  };

  // "Guardar y volver": same validation and save as the button, without this form's redirect (#77).
  const submitWithoutRedirect = () =>
    new Promise<boolean>((resolve) => {
      void handleSubmit(
        async (data) => resolve(await saveDocument(data)),
        (formErrors) => {
          onInvalid(formErrors);
          resolve(false);
        },
      )();
    });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, onInvalid)} className="doc-form w-full">
      <h1 className="doc-title">Formulario de Seguro Inmueble</h1>
      <p className="doc-subtitle">Propiedad actual: #{propertyId || "sin seleccionar"}</p>
      <fieldset className="doc-fieldset">
        <legend className="doc-legend"><h2>Responsable del Seguro ARM</h2></legend>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap mt-4">
          <section>
            <label htmlFor="nombre-completo" className="block text-gray-300 mb-1">Nombre completo</label>
            <input
              id="nombre-completo"
              type="text"
              className="doc-input"
              readOnly={isReadOnly}
              {...register("name", { required: "Este campo es obligatorio" })}
            />
            {errors.name && <p className="form-error">{errors.name.message}</p>}
          </section>
          <section>
            <label htmlFor="telefono" className="block text-gray-300 mb-1">Teléfono</label>
            <input
              id="telefono"
              type="tel"
              className="doc-input"
              readOnly={isReadOnly}
              {...register("phone", {
                validate: (value) => isValidPhoneNumber(value) || PHONE_VALIDATION_MESSAGE,
              })}
            />
            {errors.phone && <p className="form-error">{errors.phone.message}</p>}
          </section>
        </div>
      </fieldset>

      <fieldset className="doc-fieldset">
        <legend className="doc-legend"><h2>Contacto</h2></legend>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 mt-4">
          <section>
            <label htmlFor="email" className="block text-gray-300 mb-1">E-mail</label>
            <input
              id="email"
              type="email"
              className="doc-input"
              readOnly={isReadOnly}
              {...register("email", {
                required: "Este campo es obligatorio",
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Ingresá un email válido." },
              })}
            />
            {errors.email && <p className="form-error" role="alert">{errors.email.message}</p>}
          </section>
          <section>
            <label htmlFor="bien-asegurado" className="block text-gray-300 mb-1">Bien asegurado</label>
            <select
              id="bien-asegurado"
              className="doc-input"
              disabled={isReadOnly}
              {...register("insuredProperty", { required: "Este campo es obligatorio" })}
            >
              <option value="">Seleccionar</option>
              <option value="Templo">Templo</option>
              <option value="Terreno">Terreno</option>
              <option value="Antena">Antena</option>
              <option value="Casa">Casa</option>
              <option value="Departamento">Departamento</option>
              <option value="Instituciones Educativas">Instituciones Educativas</option>
              <option value="Predios">Predios</option>
              <option value="Salon">Salon</option>
              <option value="Tinglado">Tinglado</option>
              <option value="Antena Interna">Antena Interna</option>
              <option value="Antena Externa">Antena Externa</option>
            </select>
            {errors.insuredProperty && <p className="form-error">{errors.insuredProperty.message}</p>}
          </section>
        </div>
      </fieldset>

      <fieldset className="doc-fieldset">
        <legend className="doc-legend"><h2>Tipo de seguro que se registra</h2></legend>
        <section>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 mt-4">
            <label className="block text-gray-300 mb-1">Responsabilidad Civil</label>
            <div className="flex flex-col">
              <label className="block text-gray-300 mb-1">
                <input type="checkbox" disabled={isReadOnly} {...register("insuranceARM")} className="mr-2" />
                Aseguradora ARM
              </label>
              <label className="block text-gray-300 mb-1">
                <input type="checkbox" disabled={isReadOnly} {...register("insuranceASE")} className="mr-2" />
                Aseguradora ASE
              </label>
            </div>
          </div>
          <div className="flex justify-center items-center w-full space-x-4">
            <label className="block text-gray-300 mb-1 flex-1 p-4">
              <input type="checkbox" disabled={isReadOnly} {...register("team")} className="mr-2" />
              Equipo
            </label>
            <label className="block text-gray-300 mb-1 flex-1 p-4">
              <input type="checkbox" disabled={isReadOnly} {...register("content")} className="mr-2" />
              Contenido
            </label>
            <label className="block text-gray-300 mb-1 flex-1 p-4">
              <input type="checkbox" disabled={isReadOnly} {...register("values")} className="mr-2" />
              Valores
            </label>
          </div>
        </section>
      </fieldset>

      <fieldset className="doc-fieldset">
        <legend className="doc-legend"><h2>Formulario del seguro</h2></legend>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 mt-4">
          <div>
            <label htmlFor="insuranceDate" className="block text-gray-300 mb-1">Fecha</label>
            <input
              id="insuranceDate"
              type="date"
              className="doc-input"
              readOnly={isReadOnly}
              min={isCreate ? todayCalendarDate() : undefined}
              {...register("insuranceDate", {
                required: "Este campo es obligatorio",
                validate: notPastDateRule(isCreate),
              })}
            />
            {errors.insuranceDate && <p className="form-error">{errors.insuranceDate.message}</p>}
          </div>
          <div>
            <label htmlFor="insuranceImage" className="block text-gray-300 mb-1">Imagen de Póliza</label>
            <input id="insuranceImage" type="file" accept="image/*" className="doc-input" disabled={isReadOnly} onChange={(e) => handleImageUpload(e, "insuranceImage")} />
            {renderImagePreviewActions("insuranceImage", "Póliza")}
          </div>
        </div>
      </fieldset>
      <fieldset className="doc-fieldset">
        <legend className="doc-legend"><h2>Formulario anual</h2></legend>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 mt-4">
          <div>
            <label htmlFor="AnualFormDate" className="block text-gray-300 mb-1">Fecha</label>
            <input
              id="AnualFormDate"
              type="date"
              className="doc-input"
              readOnly={isReadOnly}
              min={isCreate ? todayCalendarDate() : undefined}
              {...register("AnualFormDate", {
                required: "Este campo es obligatorio",
                validate: notPastDateRule(isCreate),
              })}
            />
            {errors.AnualFormDate && <p className="form-error">{errors.AnualFormDate.message}</p>}
          </div>
          <div>
            <label htmlFor="AnualFormImage" className="block text-gray-300 mb-1">Imagen de Formulario Anual</label>
            <input id="AnualFormImage" type="file" accept="image/*" className="doc-input" disabled={isReadOnly} onChange={(e) => handleImageUpload(e, "AnualFormImage")} />
            {renderImagePreviewActions("AnualFormImage", "Formulario Anual")}
          </div>
        </div>
      </fieldset>
      <fieldset className="doc-fieldset">
        <section>
          <label htmlFor="observaciones" className="block text-gray-300 mb-1">Observaciones</label>
          <textarea
            id="observaciones"
            className="doc-input"
            readOnly={isReadOnly}
            {...register("observations")}
          />
        </section>
      </fieldset>

      {!isReadOnly && (
        <button type="submit" disabled={loading} className="action-button-primary mt-6 w-full">
          {loading ? "Guardando..." : "Guardar"}
        </button>
      )}
    </form>
  );
};

export default InsuranceForm;
