import { request } from "../api/client";
import { createContext, useContext, useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const Context = createContext(null);
export const useCloset = () => useContext(Context);
export function useResource(path, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => request(path), enabled });
}
export function useAction() {
  const client = useQueryClient();
  const { notify } = useCloset();
  return useMutation({
    mutationFn: ({ path, method = "POST", data }) =>
      request(path, method, data),
    onSuccess: async (result, { refresh = [], message, done }) => {
      await Promise.all(
        refresh.map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
      if (message) notify(message);
      done?.(result);
    },
    onError: (error) => notify(error.message),
  });
}
export function usePreview(file) {
  const [src, setSrc] = useState();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src;
}
