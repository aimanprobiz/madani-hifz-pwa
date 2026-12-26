import React from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Search, X } from "lucide-react";
import { getSearchedPage, normalizeSearch } from "../domain/listSearch";

interface ListSearchProps {
  value: string;
  placeholder: string;
  resultCount: number;
  onChange: (value: string) => void;
}

/** Search box above the Surah and Juz' lists, with a shortcut when a page number is typed. */
export const ListSearch: React.FC<ListSearchProps> = ({
  value,
  placeholder,
  resultCount,
  onChange,
}) => {
  const navigate = useNavigate();
  const page = getSearchedPage(normalizeSearch(value));

  return (
    <>
      <div className="list-search">
        <Search size={18} aria-hidden="true" />
        <input
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        {value && (
          <button type="button" onClick={() => onChange("")} aria-label="Clear search">
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {page !== null && (
        <button type="button" className="list-page-link" onClick={() => navigate(`/page/${page}`)}>
          <BookOpen size={18} aria-hidden="true" />
          <span>Open Mushaf page {page}</span>
        </button>
      )}
      {resultCount === 0 && page === null && (
        <p className="list-empty muted" role="status">
          Nothing found for “{value.trim()}”
        </p>
      )}
    </>
  );
};
