import { createId } from "@paralleldrive/cuid2";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { queuedAsyncStorage } from "../utils/asyncStorageQueue";
import { cardSyncService } from "../services/cardSyncService";
import { moonService } from "../services/moonService";
import { supabase } from "../services/supabaseClient";
import { walletBalanceService } from "../services/walletBalanceService";
import {
    AddBalanceToCardResponse,
    Card,
    CreateCardResponse,
    GenerateInvoiceResponse
} from "../types/Card";

interface CardState {
  // Card data
  cards: Card[];
  currentCard: Card | null;

  // Loading states
  isLoading: boolean;
  isCreatingCard: boolean;
  isLoadingCards: boolean;
  isAddingBalance: boolean;
  isGeneratingInvoice: boolean;

  // Error states
  error: string | null;
  createCardError: string | null;
  addBalanceError: string | null;
  generateInvoiceError: string | null;

  // Cache management
  lastFetchedAt: Date | null;
  cacheValidityMs: number; // 5 minutes for card data

  // Moon Reserve balance
  moonReserveBalance: number | null;

  // Actions
  loadUserCards: (profileId: string, forceRefresh?: boolean) => Promise<void>;
  createCard: (
    profileId: string,
    cardProductId: string,
    userId: string
  ) => Promise<CreateCardResponse>;
  getCardById: (cardId: string) => Promise<Card | null>;
  refreshCards: (profileId: string) => Promise<void>;
  toggleCardFreeze: (cardId: string, freeze: boolean) => Promise<boolean>;
  syncMoonCards: (profileId: string) => Promise<{
    success: boolean;
    synced: number;
    errors: string[];
    details: { created: number; updated: number; skipped: number };
  }>;
  autoSyncCardsWithMoon: (profileId: string, supabaseCards: Card[]) => Promise<void>;

  // Balance management actions
  addBalanceToCard: (moonCardId: string, amount: number) => Promise<AddBalanceToCardResponse>;
  generateInvoice: (
    creditPurchaseAmount: number,
    blockchain?: string,
    currency?: string
  ) => Promise<GenerateInvoiceResponse>;
  getMoonReserveBalance: () => Promise<{
    success: boolean;
    balance?: number;
    error?: string;
  }>;
  checkCardProductSupportsBalance: (cardProductId: string) => Promise<boolean>;

  // Utility methods
  clearError: () => void;
  clearCreateCardError: () => void;
  clearAddBalanceError: () => void;
  clearGenerateInvoiceError: () => void;
  clearAllData: () => void;
  isCardsCacheFresh: () => boolean;

  // Card display helpers
  getMaskedPan: (pan: string) => string;
  getActiveCards: () => Card[];
}

export const useCardStore = create<CardState>()(
  persist(
    (set, get) => ({
      // Initial state
      cards: [],
      currentCard: null,
      isLoading: false,
      isCreatingCard: false,
      isLoadingCards: false,
      isAddingBalance: false,
      isGeneratingInvoice: false,
      error: null,
      createCardError: null,
      addBalanceError: null,
      generateInvoiceError: null,
      lastFetchedAt: null,
      cacheValidityMs: 5 * 60 * 1000, // 5 minutes
      moonReserveBalance: null,

      // Load user cards from Supabase with auto-sync from Moon
      loadUserCards: async (profileId: string, forceRefresh = false) => {
        const state = get();

        // Check cache freshness unless forcing refresh
        if (!forceRefresh && state.isCardsCacheFresh()) {
          console.log("📱 Using cached cards data");
          return;
        }

        set({ isLoadingCards: true, error: null });

        try {
          console.log("📱 Loading cards for profile:", profileId);

          // First, load cards from Supabase
          const { data, error } = await supabase
            .from("cards")
            .select("*")
            .eq("profile_id", profileId)
            .eq("is_active", true)
            .order("createdAt", { ascending: false });

          if (error) {
            console.error("❌ Error loading cards:", error);
            set({ error: "Error cargando tarjetas", isLoadingCards: false });
            return;
          }

          const supabaseCards = (data || []) as Card[];
          console.log(`✅ Loaded ${supabaseCards.length} cards from Supabase`);

          // Auto-sync with Moon API to detect changes
          if (supabaseCards.length > 0) {
            console.log("🔄 Auto-syncing cards with Moon API...");
            await state.autoSyncCardsWithMoon(profileId, supabaseCards);
          }

          // Reload cards after potential sync updates
          const { data: updatedData, error: updatedError } = await supabase
            .from("cards")
            .select("*")
            .eq("profile_id", profileId)
            .eq("is_active", true)
            .order("createdAt", { ascending: false });

          if (updatedError) {
            console.error("❌ Error reloading cards after sync:", updatedError);
            // Use the original data if reload fails
            set({
              cards: supabaseCards,
              currentCard: supabaseCards.length > 0 ? supabaseCards[0] : null,
              lastFetchedAt: new Date(),
              isLoadingCards: false,
            });
            return;
          }

          const finalCards = (updatedData || []) as Card[];
          console.log(`✅ Final cards loaded: ${finalCards.length}`);

          set({
            cards: finalCards,
            currentCard: finalCards.length > 0 ? finalCards[0] : null,
            lastFetchedAt: new Date(),
            isLoadingCards: false,
          });
        } catch (err) {
          console.error("💥 Error loading cards:", err);
          set({
            error: "Error inesperado cargando tarjetas",
            isLoadingCards: false,
          });
        }
      },

      // Create new card
      createCard: async (
        profileId: string,
        cardProductId: string,
        userId: string
      ): Promise<CreateCardResponse> => {
        set({ isCreatingCard: true, createCardError: null });

        try {
          console.log("💳 Creating new card for profile:", profileId);
          console.log("💳 Creating Moon card with product ID:", cardProductId);
          console.log("👤 User ID for Moon API:", userId);

          // Create card with $0 balance - no need to check user balance or product minimums
          const amount = 0;
          console.log("💳 Creating card with $0 initial balance");

          // Call Moon API to create card with required parameters
          console.log("🔄 Creating card with Moon API...");
          const moonResponse = await moonService.createCard(cardProductId, userId);

          if (!moonResponse.success || !moonResponse.data) {
            const errorMsg = moonResponse.error || "Error creando tarjeta en Moon API";
            set({
              createCardError: errorMsg,
              isCreatingCard: false,
            });
            return { success: false, error: errorMsg };
          }

          const moonCard = moonResponse.data;
          console.log(
            "🔍 Debug - Moon Response Full:",
            JSON.stringify(moonResponse, null, 2)
          );
          console.log(
            "🔍 Debug - Moon Card Data:",
            JSON.stringify(moonCard, null, 2)
          );
          console.log("🔍 Debug - Moon Card ID:", moonCard?.id);

          // Use the actual Moon card ID from the API response
          const moonCardId = moonCard.id;
          console.log("🔍 Debug - Using Moon Card ID:", moonCardId);

          // Handle missing available_balance by using balance as fallback
          let availableBalance = moonCard.available_balance;
          if (availableBalance === undefined || availableBalance === null) {
            console.log("⚠️ available_balance not provided by Moon API, using balance as fallback");
            availableBalance = moonCard.balance;
            console.log("✅ Using balance as available_balance:", availableBalance);
          } else {
            console.log("✅ available_balance provided by Moon API:", availableBalance);
          }

          console.log("📊 Final values for Supabase:");
          console.log("  - balance:", moonCard.balance);
          console.log("  - available_balance:", availableBalance);
          console.log("  - expiration:", moonCard.expiration);
          console.log("  - display_expiration:", moonCard.display_expiration);
          console.log("  - card_product_id:", moonCard.card_product_id);
          console.log("  - pan:", moonCard.pan);
          console.log("  - cvv:", moonCard.cvv);
          console.log("  - support_token:", moonCard.support_token);

          // Validate that we have all required fields (except id which we generate)
          const missingFields: string[] = [];
          if (moonCard.balance === undefined || moonCard.balance === null)
            missingFields.push("balance");
          if (moonCard.expiration === undefined || moonCard.expiration === null)
            missingFields.push("expiration");
          if (
            moonCard.display_expiration === undefined ||
            moonCard.display_expiration === null
          )
            missingFields.push("display_expiration");
          if (
            moonCard.card_product_id === undefined ||
            moonCard.card_product_id === null
          )
            missingFields.push("card_product_id");
          if (moonCard.pan === undefined || moonCard.pan === null)
            missingFields.push("pan");
          if (moonCard.cvv === undefined || moonCard.cvv === null)
            missingFields.push("cvv");
          if (
            moonCard.support_token === undefined ||
            moonCard.support_token === null
          )
            missingFields.push("support_token");

          if (missingFields.length > 0) {
            const errorMsg = `Campos faltantes en la respuesta de Moon API: ${missingFields.join(
              ", "
            )}`;
            console.error("❌", errorMsg);
            set({
              createCardError: errorMsg,
              isCreatingCard: false,
            });
            return { success: false, error: errorMsg };
          }

          console.log("✅ All required fields validated successfully");

          // Generate our own UUID for Supabase (React Native compatible)
          const cardId = createId();
          console.log("🆔 Generated Supabase card ID:", cardId);

          // Prepare card data for Supabase using our generated moon_card_id
          const cardData = {
            id: cardId,
            profile_id: profileId,
            moon_card_id: moonCardId, // Use the actual Moon card ID
            balance: Number(moonCard.balance),
            available_balance: Number(availableBalance), // Use the fallback value
            expiration: moonCard.expiration,
            display_expiration: moonCard.display_expiration,
            card_product_id: moonCard.card_product_id,
            pan: moonCard.pan,
            cvv: moonCard.cvv,
            support_token: moonCard.support_token,
            terminated: Boolean(moonCard.terminated),
            frozen: Boolean(moonCard.frozen),
            is_active: true,
            updatedAt: new Date().toISOString(), // Add required updatedAt field
          };

          console.log("📦 Card data to insert:", JSON.stringify(cardData, null, 2));

          // Save to Supabase
          console.log("💾 Attempting to save card to Supabase...");
          console.log("💾 Profile ID:", profileId);
          console.log("💾 Moon Card ID:", moonCardId);
          console.log("💾 Supabase Card ID:", cardId);
          
          try {
            console.log("💾 Executing Supabase insert...");
            const { data, error } = await supabase
              .from("cards")
              .insert(cardData)
              .select()
              .single();

            if (error) {
              console.error("❌ Error saving card to Supabase:", error);
              console.error("❌ Error details:", JSON.stringify(error, null, 2));
              
              // Check if it's a duplicate moon_card_id error
              if (error.code === '23505' && error.message.includes('moon_card_id')) {
                console.error("❌ Duplicate moon_card_id detected, this should not happen with real Moon IDs");
                set({
                  createCardError: "Error: ID de tarjeta duplicado (error interno)",
                  isCreatingCard: false,
                });
                return { success: false, error: "Error: ID de tarjeta duplicado (error interno)" };
              }
              
              set({
                createCardError: "Error guardando tarjeta",
                isCreatingCard: false,
              });
              return { success: false, error: "Error guardando tarjeta" };
            }

            const newCard = data as Card;
            console.log("✅ Card created successfully in Supabase:", newCard.id);
            console.log("✅ Using generated moon_card_id:", newCard.moon_card_id);
            console.log("✅ Card data from Supabase:", JSON.stringify(newCard, null, 2));

            // Update store with new card
            const state = get();
            set({
              cards: [newCard, ...state.cards],
              currentCard: newCard,
              isCreatingCard: false,
              lastFetchedAt: new Date(),
            });

            console.log("✅ Store updated with new card");
            return { success: true, card: newCard };
          } catch (dbError) {
            console.error("💥 Database operation error:", dbError);
            console.error("💥 Database error stack:", dbError instanceof Error ? dbError.stack : 'No stack available');
            set({
              createCardError: "Error de base de datos",
              isCreatingCard: false,
            });
            return { success: false, error: "Error de base de datos" };
          }
        } catch (err) {
          console.error("💥 Error creating card:", err);
          console.error("💥 Error stack:", err instanceof Error ? err.stack : 'No stack available');
          const errorMsg = "Error inesperado creando tarjeta";
          set({
            createCardError: errorMsg,
            isCreatingCard: false,
          });
          return { success: false, error: errorMsg };
        }
      },

      // Get card by ID
      getCardById: async (cardId: string): Promise<Card | null> => {
        // First check local store
        const state = get();
        const localCard = state.cards.find((card) => card.id === cardId);
        if (localCard) {
          return localCard;
        }

        // If not found locally, fetch from Supabase
        try {
          const { data, error } = await supabase
            .from("cards")
            .select("*")
            .eq("id", cardId)
            .eq("is_active", true)
            .single();

          if (error || !data) {
            return null;
          }

          return data as Card;
        } catch (err) {
          console.error("Error fetching card by ID:", err);
          return null;
        }
      },

      // Refresh cards data
      refreshCards: async (profileId: string) => {
        await get().loadUserCards(profileId, true);
      },

      // Toggle card freeze status
      toggleCardFreeze: async (
        cardId: string,
        freeze: boolean
      ): Promise<boolean> => {
        try {
          set({ isLoading: true, error: null });

          // Update in Supabase
          const { error } = await supabase
            .from("cards")
            .update({
              frozen: freeze,
              updatedAt: new Date().toISOString(),
            })
            .eq("id", cardId);

          if (error) {
            console.error("Error updating card freeze status:", error);
            set({
              error: "Error actualizando estado de tarjeta",
              isLoading: false,
            });
            return false;
          }

          // Update local store
          const state = get();
          const updatedCards = state.cards.map((card) =>
            card.id === cardId
              ? { ...card, frozen: freeze, updatedAt: new Date().toISOString() }
              : card
          );

          set({
            cards: updatedCards,
            currentCard:
              state.currentCard?.id === cardId
                ? { ...state.currentCard, frozen: freeze }
                : state.currentCard,
            isLoading: false,
          });

          return true;
        } catch (err) {
          console.error("Error toggling card freeze:", err);
          set({ error: "Error inesperado", isLoading: false });
          return false;
        }
      },

      // Sync Moon cards to Supabase
      syncMoonCards: async (profileId: string) => {
        console.log("🔄 Starting Moon cards sync from store...");
        const result = await cardSyncService.syncMoonCardsToSupabase(profileId);
        
        if (result.success) {
          // Refresh cards after successful sync
          await get().loadUserCards(profileId, true);
        }
        
        return result;
      },

      // Auto-sync cards with Moon API to detect changes
      autoSyncCardsWithMoon: async (profileId: string, supabaseCards: Card[]) => {
        try {
          console.log("🔄 Auto-syncing cards with Moon API...");
          let syncedCount = 0;
          let errorCount = 0;

          for (const supabaseCard of supabaseCards) {
            try {
              console.log(`🔍 Checking card ${supabaseCard.moon_card_id} for changes...`);
              
              // Get current data from Moon API
              const moonResponse = await moonService.getCard(supabaseCard.moon_card_id);
              
              if (!moonResponse.success || !moonResponse.data) {
                console.warn(`⚠️ Could not fetch Moon data for card ${supabaseCard.moon_card_id}:`, moonResponse.error);
                errorCount++;
                continue;
              }

              const moonCard = moonResponse.data as any;
              
              // Compare key fields to detect changes
              const moonBalance = Number(moonCard.balance);
              const moonAvailableBalance = moonCard.available_balance !== undefined ? Number(moonCard.available_balance) : moonBalance;
              const moonFrozen = Boolean(moonCard.frozen);
              const moonTerminated = Boolean(moonCard.terminated);

              const hasBalanceChange = moonBalance !== supabaseCard.balance;
              const hasAvailableBalanceChange = moonAvailableBalance !== supabaseCard.available_balance;
              const hasFrozenChange = moonFrozen !== supabaseCard.frozen;
              const hasTerminatedChange = moonTerminated !== supabaseCard.terminated;

              if (hasBalanceChange || hasAvailableBalanceChange || hasFrozenChange || hasTerminatedChange) {
                console.log(`🔄 Changes detected for card ${supabaseCard.moon_card_id}:`);
                if (hasBalanceChange) console.log(`  💰 Balance: ${supabaseCard.balance} → ${moonBalance}`);
                if (hasAvailableBalanceChange) console.log(`  💳 Available: ${supabaseCard.available_balance} → ${moonAvailableBalance}`);
                if (hasFrozenChange) console.log(`  🧊 Frozen: ${supabaseCard.frozen} → ${moonFrozen}`);
                if (hasTerminatedChange) console.log(`  ❌ Terminated: ${supabaseCard.terminated} → ${moonTerminated}`);

                // Sync this specific card
                const syncResult = await cardSyncService.syncSingleMoonCard(profileId, supabaseCard.moon_card_id);
                
                if (syncResult.success) {
                  console.log(`✅ Card ${supabaseCard.moon_card_id} synced successfully`);
                  syncedCount++;
                } else {
                  console.error(`❌ Failed to sync card ${supabaseCard.moon_card_id}:`, syncResult.error);
                  errorCount++;
                }
              } else {
                console.log(`✅ Card ${supabaseCard.moon_card_id} is up to date`);
              }
            } catch (cardError) {
              console.error(`💥 Error processing card ${supabaseCard.moon_card_id}:`, cardError);
              errorCount++;
            }
          }

          console.log(`🏁 Auto-sync completed: ${syncedCount} synced, ${errorCount} errors`);
        } catch (error) {
          console.error("💥 Auto-sync failed:", error);
        }
      },

      // Balance management actions
      addBalanceToCard: async (moonCardId: string, amount: number) => {
        set({ isAddingBalance: true, addBalanceError: null });

        try {
          console.log('💰 Adding balance to card:', moonCardId, 'Amount:', amount);
          
          const response = await moonService.addBalanceToCard(moonCardId, amount);
          
          if (response.success && response.data) {
            // Update the card in local store if it exists
            const state = get();
            const updatedCards = state.cards.map((card) =>
              card.moon_card_id === moonCardId
                ? {
                    ...card,
                    balance: Number(response.data!.balance),
                    available_balance: Number(response.data!.available_balance),
                    updatedAt: new Date().toISOString(),
                  }
                : card
            );

            set({
              cards: updatedCards,
              currentCard:
                state.currentCard?.moon_card_id === moonCardId
                  ? {
                      ...state.currentCard,
                      balance: Number(response.data!.balance),
                      available_balance: Number(response.data!.available_balance),
                    }
                  : state.currentCard,
              isAddingBalance: false,
            });

            // Sync the updated card to Supabase
            try {
              console.log('🔄 Syncing updated card to Supabase...');
              const card = state.cards.find(c => c.moon_card_id === moonCardId);
              if (card) {
                console.log('📋 Found card for sync:', card.id, 'Profile ID:', card.profile_id);
                const syncResult = await cardSyncService.syncSingleMoonCard(card.profile_id, moonCardId);
                if (syncResult.success) {
                  console.log('✅ Card synced to Supabase successfully');
                } else {
                  console.error('❌ Card sync failed:', syncResult.error);
                }
              } else {
                console.warn('⚠️ Card not found in store for sync:', moonCardId);
              }
            } catch (syncError) {
              console.error('⚠️ Error syncing card to Supabase:', syncError);
              // Don't fail the operation if sync fails, just log it
            }

            return {
              success: true,
              card: response.data,
            };
          } else {
            set({
              isAddingBalance: false,
              addBalanceError: response.error || 'Error agregando balance a la tarjeta',
            });
            return {
              success: false,
              error: response.error || 'Error agregando balance a la tarjeta',
            };
          }
        } catch (error) {
          console.error('💥 Error adding balance to card:', error);
          set({
            isAddingBalance: false,
            addBalanceError: 'Error inesperado agregando balance a la tarjeta',
          });
          return {
            success: false,
            error: 'Error inesperado agregando balance a la tarjeta',
          };
        }
      },

      generateInvoice: async (
        creditPurchaseAmount: number,
        blockchain: string = "POLY",
        currency: string = "USDC"
      ) => {
        set({ isGeneratingInvoice: true, generateInvoiceError: null });

        try {
          console.log('🧾 Generating invoice for Moon Reserve...');
          console.log(`💰 Amount: $${creditPurchaseAmount}, Blockchain: ${blockchain}, Currency: ${currency}`);
          
          const response = await moonService.generateInvoice(creditPurchaseAmount, blockchain, currency);
          
          if (response.success && response.data) {
            set({ isGeneratingInvoice: false });
            return {
              success: true,
              invoice: response.data.invoice,
            };
          } else {
            set({
              isGeneratingInvoice: false,
              generateInvoiceError: response.error || 'Error generando invoice',
            });
            return {
              success: false,
              error: response.error || 'Error generando invoice',
            };
          }
        } catch (error) {
          console.error('💥 Error generating invoice:', error);
          set({
            isGeneratingInvoice: false,
            generateInvoiceError: 'Error inesperado generando invoice',
          });
          return {
            success: false,
            error: 'Error inesperado generando invoice',
          };
        }
      },

      getMoonReserveBalance: async () => {
        try {
          console.log('🌙 Getting Moon Reserve balance...');
          
          const response = await moonService.getMoonReserveBalance();
          
          if (response.success && response.data) {
            set({ moonReserveBalance: response.data.balance });
            return {
              success: true,
              balance: response.data.balance,
            };
          } else {
            return {
              success: false,
              error: response.error || 'Error obteniendo balance de Moon Reserve',
            };
          }
        } catch (error) {
          console.error('💥 Error getting Moon Reserve balance:', error);
          return {
            success: false,
            error: 'Error inesperado obteniendo balance de Moon Reserve',
          };
        }
      },

      // Check if card product supports adding balance
      checkCardProductSupportsBalance: async (cardProductId: string): Promise<boolean> => {
        try {
          console.log('🔍 Checking if card product supports balance:', cardProductId);
          
          // Get all card products to find the specific one
          const response = await moonService.getCardProducts(50); // Get more products to ensure we find it
          
          if (response.success && response.data) {
            const product = response.data.card_products.find(p => p.id === cardProductId);
            
            if (product) {
              console.log('📋 Found card product:', product.name);
              
              // Check product categories and name for clues about capabilities
              const productName = product.name.toLowerCase();
              const categories = product.categories.map(cat => cat.toLowerCase());
              
              // Check if it's a gift card or prepaid card that might not support reloads
              const isGiftCard = productName.includes('gift') || categories.includes('gift');
              const isPrepaid = productName.includes('prepaid') || categories.includes('prepaid');
              
              // For now, assume gift cards and some prepaid cards don't support reloads
              // This is a heuristic and can be refined based on actual product data
              const supportsBalance = !isGiftCard && !isPrepaid;
              
              console.log('📋 Product analysis:', {
                name: product.name,
                categories: product.categories,
                isGiftCard,
                isPrepaid,
                supportsBalance
              });
              
              return supportsBalance;
            } else {
              console.warn('⚠️ Card product not found:', cardProductId);
              return false;
            }
          } else {
            console.error('❌ Error getting card products:', response.error);
            return false;
          }
        } catch (error) {
          console.error('💥 Error checking card product capabilities:', error);
          return false;
        }
      },

      // Utility methods
      clearError: () => set({ error: null }),
      clearCreateCardError: () => set({ createCardError: null }),
      clearAddBalanceError: () => set({ addBalanceError: null }),
      clearGenerateInvoiceError: () => set({ generateInvoiceError: null }),
      clearAllData: () =>
        set({
          cards: [],
          currentCard: null,
          error: null,
          createCardError: null,
          lastFetchedAt: null,
        }),

      isCardsCacheFresh: () => {
        const state = get();
        if (!state.lastFetchedAt) return false;

        const now = new Date().getTime();
        const lastFetch = new Date(state.lastFetchedAt).getTime();
        return now - lastFetch < state.cacheValidityMs;
      },

      // Card display helpers
      getMaskedPan: (pan: string) => {
        if (!pan || pan.length < 4) return "****";
        return `**** **** **** ${pan.slice(-4)}`;
      },

      getActiveCards: () => {
        return get().cards.filter((card) => card.is_active && !card.terminated);
      },
    }),
    {
      name: "card-store",
      storage: createJSONStorage(() => queuedAsyncStorage),
      partialize: (state) => ({
        cards: state.cards,
        currentCard: state.currentCard,
        lastFetchedAt: state.lastFetchedAt,
      }),
    }
  )
);
