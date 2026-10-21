import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useCreateFeeder } from "@/api/feeders";
import Input from "@/components/form/input/InputField";
import Button from "@/components/ui/button/Button";

export default function FeederAddForm() {
  const { t } = useTranslation();
  const create = useCreateFeeder();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !location.trim()) return;
    create.mutate(
      { name: name.trim(), location: location.trim() },
      {
        onSuccess: () => {
          setName("");
          setLocation("");
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-start gap-3">
      <div className="min-w-48 flex-1">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("feeders.namePlaceholder")}
        />
      </div>
      <div className="min-w-48 flex-1">
        <Input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder={t("feeders.locationPlaceholder")}
          error={create.isError}
          hint={create.isError ? t("feeders.createError") : undefined}
        />
      </div>
      {/* Button renders a <button> with no type, so it submits the form. */}
      <Button disabled={create.isPending}>
        {create.isPending ? t("feeders.creating") : t("feeders.add")}
      </Button>
    </form>
  );
}
