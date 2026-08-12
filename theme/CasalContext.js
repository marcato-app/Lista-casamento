import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";

const CasalContext = createContext({
  casal: null,
  loading: true,
  erro: "",
  refetch: async () => {},
  salvar: async () => {},
});

export function CasalProvider({ children }) {
  const { user } = useAuth();
  const [casal, setCasal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");

  const buscar = useCallback(async () => {
    if (!user) {
      setCasal(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErro("");

    const { data, error } = await supabase
      .from("casais")
      .select("*")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (error) {
      setErro(error.message);
    } else {
      setCasal(data);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    buscar();
  }, [buscar]);

  // Cria (primeira vez, onboarding) ou atualiza os dados do casal.
  async function salvar(dados) {
    if (!user) throw new Error("Não autenticado.");

    if (casal?.id) {
      const { data, error } = await supabase
        .from("casais")
        .update(dados)
        .eq("id", casal.id)
        .select()
        .single();
      if (error) throw error;
      setCasal(data);
      return data;
    }

    const { data, error } = await supabase
      .from("casais")
      .insert({ ...dados, auth_user_id: user.id })
      .select()
      .single();
    if (error) throw error;
    setCasal(data);
    return data;
  }

  return (
    <CasalContext.Provider value={{ casal, loading, erro, refetch: buscar, salvar }}>
      {children}
    </CasalContext.Provider>
  );
}

export function useCasal() {
  return useContext(CasalContext);
}
