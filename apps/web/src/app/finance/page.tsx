"use client";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Wallet,
  DollarSign,
  TrendingUp,
  BarChart3,
  Plus,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Wheat,
} from "lucide-react";
import { Farm, FinanceSummary, VolumeUnit, ExpenseCategory } from "@gebere/shared";
import { apiClient } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { platformTranslations } from "@/lib/i18n";

export default function FinanceDashboardPage() {
  const copy = useCopy();
  const { language } = useApp();
  const t = platformTranslations[language];
  // Real data state
  const [farms, setFarms] = useState<Farm[]>([]);
  const [financeData, setFinanceData] = useState<FinanceSummary | null>(null);

  // Filters
  const [selectedFarm, setSelectedFarm] = useState("All");
  const year = new Date().getFullYear();
  const [selectedSeason, setSelectedSeason] = useState(`Meher ${year}`);
  const [refresh, setRefresh] = useState(0);
  const [reportError, setReportError] = useState(false);

  // Segmented Card Tab: "expense" | "harvest"
  const [activeEntryTab, setActiveEntryTab] = useState<"expense" | "harvest">("expense");

  // Expense form inputs
  const [expenseFarmId, setExpenseFarmId] = useState("");
  const [category, setCategory] = useState("Fertilizer");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split("T")[0]);
  const [expenseNotes, setExpenseNotes] = useState("");
  const [submittingExpense, setSubmittingExpense] = useState(false);

  // Harvest form inputs
  const [harvestFarmId, setHarvestFarmId] = useState("");
  const [harvestCrop, setHarvestCrop] = useState("Teff");
  const [harvestQuantity, setHarvestQuantity] = useState("");
  const [harvestUnit, setHarvestUnit] = useState<VolumeUnit>("Quintals");
  const [harvestPrice, setHarvestPrice] = useState("");
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().split("T")[0]);
  const [harvestBuyer, setHarvestBuyer] = useState("");
  const [harvestNotes, setHarvestNotes] = useState("");
  const [submittingHarvest, setSubmittingHarvest] = useState(false);

  // Status feedback
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.getFarms(true).then((items) => {
      setFarms(items);
      if (items.length) {
        setExpenseFarmId(items[0].id);
        setHarvestFarmId(items[0].id);
      }
    }).catch(() => setFormError("Could not load farms. Sign in and retry."));
  }, []);

  useEffect(() => {
    let current = true;
    apiClient.getFinanceSummary(selectedFarm === "All" ? undefined : selectedFarm, selectedSeason)
      .then((summary) => {
        if (current) { setFinanceData(summary); setReportError(false); }
      })
      .catch(() => { if (current) setReportError(true); });
    return () => { current = false; };
  }, [selectedFarm, selectedSeason, refresh]);

  function reloadReport() {
    setReportError(false);
    setFinanceData(null);
    setRefresh(value => value + 1);
  }

  // Derived KPI values with fallback to 0 (no hardcoded vanity numbers)
  const totalExpenses = financeData?.totalCost ?? 0;
  const totalRevenue = financeData?.totalRevenue ?? 0;
  const netProfit = financeData?.estimatedProfit ?? 0;
  const profitPerHectare = financeData?.profitPerHectare ?? 0;

  // Add Expense Submission
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseFarmId) {
      setFormError("Please select or register a farm profile before recording an expense.");
      setFormSuccess(null);
      return;
    }
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      setFormError("Please enter a valid expense amount in ETB greater than zero.");
      setFormSuccess(null);
      return;
    }

    setSubmittingExpense(true);
    setFormError(null);
    try {
      await apiClient.createExpense({
        farmId: expenseFarmId,
        season: selectedSeason,
        category: (category.toLowerCase().replace(/ /g, "_") as ExpenseCategory) || "other",
        description: expenseNotes || `${category} input`,
        amount: val,
        currency: "ETB",
        date: expenseDate || new Date().toISOString().split("T")[0],
      });

      reloadReport();
      setFormSuccess(`${copy("Expense recorded")} · ${val.toLocaleString()} ${copy("ETB")}`);
      setAmount("");
      setExpenseNotes("");
      setTimeout(() => setFormSuccess(null), 3500);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to record expense. Please try again.");
    } finally {
      setSubmittingExpense(false);
    }
  };

  // Add Harvest Submission (Replaces window.prompt with structured real record)
  const handleRecordHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!harvestFarmId) {
      setFormError("Please select or register a farm profile before recording a harvest lot.");
      setFormSuccess(null);
      return;
    }
    const qty = parseFloat(harvestQuantity);
    const prc = parseFloat(harvestPrice);
    if (isNaN(qty) || qty <= 0 || isNaN(prc) || prc <= 0) {
      setFormError("Please enter valid positive quantity and selling price.");
      setFormSuccess(null);
      return;
    }

    setSubmittingHarvest(true);
    setFormError(null);
    try {
      await apiClient.createHarvest({
        farmId: harvestFarmId,
        crop: harvestCrop,
        season: selectedSeason,
        quantity: qty,
        unit: harvestUnit,
        sellingPricePerUnit: prc,
        currency: "ETB",
        harvestDate: harvestDate || new Date().toISOString().split("T")[0],
        buyerName: harvestBuyer || undefined,
        notes: harvestNotes || undefined,
      });

      reloadReport();
      const estRev = qty * prc;
      setFormSuccess(`${copy("Harvest recorded")} · ${qty} ${copy(harvestUnit)} ${copy(harvestCrop)} · ${copy("Revenue")} ${copy("ETB")} ${estRev.toLocaleString()}`);
      setHarvestQuantity("");
      setHarvestPrice("");
      setHarvestBuyer("");
      setHarvestNotes("");
      setTimeout(() => setFormSuccess(null), 3500);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to record harvest lot. Please try again.");
    } finally {
      setSubmittingHarvest(false);
    }
  };

  // Live calculation for harvest form
  const estHarvestRevenue =
    parseFloat(harvestQuantity) > 0 && parseFloat(harvestPrice) > 0
      ? (parseFloat(harvestQuantity) * parseFloat(harvestPrice)).toLocaleString()
      : null;

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* Page Title & Filter Bar matching Image 5 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1A2E] tracking-tight">
            {copy(t.finance.title)}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {copy(t.finance.subtitle)}
          </p>
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Farm Selector */}
          <div className="flex items-center bg-white border border-[#D8D2C4] rounded-xl px-3 py-1.5 text-xs shadow-sm">
            <span className="text-gray-500 mr-2 font-medium">{copy("Farm")}</span>
            <select
              value={selectedFarm}
              aria-label={copy("Filter by Farm")}
              onChange={(e) => {
                setSelectedFarm(e.target.value);
                const id = e.target.value === "All" ? farms[0]?.id || "" : e.target.value;
                setExpenseFarmId(id);
                setHarvestFarmId(id);
                reloadReport();
              }}
              className="bg-transparent font-semibold text-[#1A1A2E] focus:outline-none cursor-pointer"
            >
              <option value="All">{copy("All Farms")}</option>
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Season Selector */}
          <div className="flex items-center bg-white border border-[#D8D2C4] rounded-xl px-3 py-1.5 text-xs shadow-sm">
            <span className="text-gray-500 mr-2 font-medium">{copy("Season")}</span>
            <select
              value={selectedSeason}
              aria-label={copy("Filter by Season")}
              onChange={(e) => { setSelectedSeason(e.target.value); reloadReport(); }}
              className="bg-transparent font-semibold text-[#1A1A2E] focus:outline-none cursor-pointer"
            >
              {Array.from({ length: Math.max(4, year - 2022) }, (_, i) => year - i)
                .flatMap(y => [`Meher ${y}`, `Belg ${y}`]).map(season => (
                  <option key={season} value={season}>{copy(season)}</option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {reportError ? <p role="alert" className="text-red-800">{copy("Report unavailable.")} <button className="underline" onClick={reloadReport}>{copy("Retry")}</button></p>
        : !financeData ? <p role="status">{copy("Loading report…")}</p> : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

        {/* KPI 1: Total Expenses */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-5 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold text-gray-500 block">{copy("Total Expenses")}</span>
              <span className="text-2xl font-extrabold text-gray-900 tracking-tight">
                {copy("ETB")} {totalExpenses.toLocaleString()}
              </span>
            </div>
          </div>

        </div>

        {/* KPI 2: Total Revenue */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-5 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold text-gray-500 block">{copy("Total Revenue")}</span>
              <span className="text-2xl font-extrabold text-gray-900 tracking-tight">
                {copy("ETB")} {totalRevenue.toLocaleString()}
              </span>
            </div>
          </div>

        </div>

        {/* KPI 3: Net Profit */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-5 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#1B4332]/10 text-[#1B4332] flex items-center justify-center flex-shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold text-gray-500 block">{copy("Net Return")}</span>
              <span className={`text-2xl font-extrabold tracking-tight ${netProfit >= 0 ? "text-[#1B4332]" : "text-red-600"}`}>
                {copy("ETB")} {netProfit.toLocaleString()}
              </span>
            </div>
          </div>

        </div>

        {/* KPI 4: Profit per Hectare */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-5 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center flex-shrink-0">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold text-gray-500 block">{copy("Return per Hectare")}</span>
              <span className="text-2xl font-extrabold text-teal-900 tracking-tight">
                {copy("ETB")} {profitPerHectare.toLocaleString()}
              </span>
            </div>
          </div>

        </div>

      </div>

      )}

      {/* Main Grid: Visual Breakdown on Left, Unified Record Entry Form on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        <section className="lg:col-span-8 space-y-5 rounded-2xl border border-[#E5DFD3] bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#1B4332]">{copy("Expense breakdown ·")} {selectedSeason}</h2>
          {financeData && !reportError && <>
            <p className="text-sm text-gray-600">{financeData.expenseCount} {financeData.expenseCount === 1 ? "expense" : "expenses"} · {financeData.harvestCount} {financeData.harvestCount === 1 ? "harvest" : "harvests"} · {financeData.cultivatedAreaHectares} ha</p>
            {financeData.categoryBreakdown.filter(item => item.amount > 0).map(item => (
              <div key={item.category}>
                <div className="flex justify-between gap-2 text-sm font-semibold"><span>{copy(item.label)}</span><span>{copy("ETB")} {item.amount.toLocaleString()} · {item.percentage}%</span></div>
                <div className="mt-2 h-3 rounded-full bg-stone-100"><div className="h-full rounded-full bg-[#2D6A4F]" style={{ width: item.percentage + "%" }} /></div>
              </div>
            ))}
            {!financeData.expenseCount && <p>{copy("No expenses recorded for this selection.")}</p>}
            <p className="border-t pt-4 text-sm">{copy("Cost per hectare · ETB")} {financeData.costPerHectare.toLocaleString()}</p>
          </>}
        </section>

        {/* Right Column (4 cols): Accessible Record Entry (Segmented Switcher) */}
        <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-6 sm:p-7 space-y-5">

          {/* Segmented Mode Selector: Log Expense vs Record Harvest */}
          <div className="flex bg-[#F5F0E8] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setActiveEntryTab("expense");
                setFormError(null);
                setFormSuccess(null);
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeEntryTab === "expense"
                ? "bg-[#2D6A4F] text-white shadow-sm"
                : "text-gray-600 hover:text-gray-900"
                }`}
            >
              {copy("Log Expense")}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveEntryTab("harvest");
                setFormError(null);
                setFormSuccess(null);
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeEntryTab === "harvest"
                ? "bg-[#2D6A4F] text-white shadow-sm"
                : "text-gray-600 hover:text-gray-900"
                }`}
            >
              {copy("Record Harvest")}
            </button>
          </div>

          {/* Notifications */}
          {formSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-[#1B4332] text-xs font-semibold p-3 rounded-xl flex items-center gap-2 animate-fade-in">
              <CheckCircle2 className="h-4 w-4 text-[#2D6A4F] shrink-0" />
              <span>{copy(formSuccess)}</span>
            </div>
          )}

          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-xs font-semibold p-3 rounded-xl flex items-center gap-2 animate-fade-in">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
              <span>{copy(formError)}</span>
            </div>
          )}

          {/* Form 1: Log Expense */}
          {activeEntryTab === "expense" ? (
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Farm")}</label>
                {farms.length === 0 ? (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                    <span>{copy("No farm registered")}</span>
                    <Link href="/farms" className="text-[#2D6A4F] font-bold hover:underline">
                      {copy("Add Farm →")}
                    </Link>
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      value={expenseFarmId}
                      aria-label={copy("Farm for Expense")}
                      onChange={(e) => setExpenseFarmId(e.target.value)}
                      className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 appearance-none pr-10 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                    >
                      {farms.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
                  </div>
                )}
              </div>

              {/* Category Dropdown */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Category")}</label>
                <div className="relative">
                  <select
                    value={category}
                    aria-label={copy("Expense Category")}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 appearance-none pr-10 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                  >
                    <option value="Fertilizer">{copy("Fertilizer (DAP / Urea / NPS)")}</option>
                    <option value="Seeds">{copy("Certified Seeds")}</option>
                    <option value="Labor">{copy("Agricultural Labor")}</option>
                    <option value="Land Preparation">{copy("Land Prep / Tractor Rental")}</option>
                    <option value="Crop Protection">{copy("Crop Protection")}</option>
                    <option value="Equipment Rental">{copy("Equipment Rental")}</option>
                    <option value="Irrigation">{copy("Irrigation / Fuel")}</option>
                    <option value="Transportation">{copy("Transportation to Market")}</option>
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
                </div>
              </div>

              {/* Amount (ETB) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Amount (ETB)")}</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={copy("e.g. 2500")}
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                  required
                />
              </div>

              {/* Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Date Incurred")}</label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                  required
                />
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Description / Receipt Note")}</label>
                <textarea
                  value={expenseNotes}
                  onChange={(e) => setExpenseNotes(e.target.value)}
                  placeholder={copy("e.g. 2 bags NPS from cooperative union")}
                  rows={2}
                  className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F] resize-none"
                ></textarea>
              </div>

              <button
                type="submit"
                disabled={submittingExpense || farms.length === 0}
                className="w-full flex items-center justify-center gap-2 bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-semibold py-3.5 rounded-xl text-sm transition-all shadow-md shadow-[#2D6A4F]/20 active:scale-[0.99] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>{copy(submittingExpense ? "Recording Expense..." : "Log Expense")}</span>
              </button>
            </form>
          ) : (
            /* Form 2: Record Harvest (Replaces window.prompt with structured real record) */
            <form onSubmit={handleRecordHarvest} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Farm")}</label>
                {farms.length === 0 ? (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                    <span>{copy("No farm registered")}</span>
                    <Link href="/farms" className="text-[#2D6A4F] font-bold hover:underline">
                      {copy("Add Farm →")}
                    </Link>
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      value={harvestFarmId}
                      aria-label={copy("Farm for Harvest")}
                      onChange={(e) => setHarvestFarmId(e.target.value)}
                      className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 appearance-none pr-10 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                    >
                      {farms.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
                  </div>
                )}
              </div>

              {/* Crop Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Crop Harvested")}</label>
                <div className="relative">
                  <select
                    value={harvestCrop}
                    aria-label={copy("Crop Harvested")}
                    onChange={(e) => setHarvestCrop(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 appearance-none pr-10 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                  >
                    <option value="Teff">{copy("Teff (Xaafii)")}</option>
                    <option value="Coffee">{copy("Coffee (Buna)")}</option>
                    <option value="Wheat">{copy("Wheat (Qamadii)")}</option>
                    <option value="Barley">{copy("Barley (Garbuu)")}</option>
                    <option value="Maize">{copy("Maize (Boqqolloo)")}</option>
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
                </div>
              </div>

              {/* Quantity and Unit in 2 columns */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">{copy("Quantity")}</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={harvestQuantity}
                    onChange={(e) => setHarvestQuantity(e.target.value)}
                    placeholder={copy("e.g. 25")}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">{copy("Unit")}</label>
                  <div className="relative">
                    <select
                      value={harvestUnit}
                      aria-label={copy("Measurement Unit")}
                      onChange={(e) => setHarvestUnit(e.target.value as VolumeUnit)}
                      className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 appearance-none pr-8 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                    >
                      <option value="Quintals">{copy("Quintals (100kg)")}</option>
                      <option value="kg">{copy("Kilograms (kg)")}</option>
                      <option value="Bags">{copy("Bags / Sacks")}</option>
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Selling Price per Unit (ETB) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-gray-700">
                    {copy("Selling Price per")} {harvestUnit.replace(/s$/, "")} {copy("(ETB)")}
                  </label>
                  {estHarvestRevenue && (
                    <span className="text-xs font-bold text-[#1B4332] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      {copy("Total:")} {estHarvestRevenue} {copy("ETB")}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={harvestPrice}
                  onChange={(e) => setHarvestPrice(e.target.value)}
                  placeholder={copy("e.g. 8500")}
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                  required
                />
              </div>

              {/* Harvest Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Harvest Date")}</label>
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                  required
                />
              </div>

              {/* Optional Buyer Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">{copy("Buyer / Cooperative Union (Optional)")}</label>
                <input
                  type="text"
                  value={harvestBuyer}
                  onChange={(e) => setHarvestBuyer(e.target.value)}
                  placeholder={copy("e.g. Ada'a Agricultural Cooperative")}
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingHarvest || farms.length === 0}
                className="w-full flex items-center justify-center gap-2 bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold py-3.5 rounded-xl text-sm transition-all shadow-md shadow-[#1B4332]/20 active:scale-[0.99] disabled:opacity-60"
              >
                <Wheat className="h-4 w-4" />
                <span>{copy(submittingHarvest ? "Recording Harvest..." : "Record Harvest Lot")}</span>
              </button>
            </form>
          )}

        </div>

      </div>

    </div>
  );
}
