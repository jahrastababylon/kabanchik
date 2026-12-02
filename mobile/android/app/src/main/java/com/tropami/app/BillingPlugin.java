package com.tropami.app;

import android.os.Build;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * „Wesprzyj zespół” — jednorazowe zakupy (consumable) przez Google Play Billing 8.
 * JS (Capacitor.Plugins.Billing):
 *   info()                      → { installer, fromPlay }  — czy aplikacja jest z Google Play
 *   products({ ids:[...] })     → { products:[{ id, title, price, micros, currency }], code }
 *   buy({ id })                 → { status:'purchased'|'pending'|'canceled'|'error', code, products }
 *   addListener('supportCompleted', cb) — zakup dokończony później (np. płatność odroczona)
 * Zakupy są od razu „zużywane”, więc można wspierać wiele razy. Nic nie odblokowują — to podziękowanie.
 */
@CapacitorPlugin(name = "Billing")
public class BillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private interface Cb { void ok(); void fail(String why); }

    private BillingClient client;
    private final Map<String, ProductDetails> details = new HashMap<>();
    private final List<Cb> waiting = new ArrayList<>();
    private boolean connecting = false;
    private PluginCall buyCall;

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
    }

    private void ready(Cb cb) {
        if (client.isReady()) { cb.ok(); return; }
        synchronized (waiting) {
            waiting.add(cb);
            if (connecting) return;
            connecting = true;
        }
        client.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult r) {
                List<Cb> list;
                synchronized (waiting) { list = new ArrayList<>(waiting); waiting.clear(); connecting = false; }
                boolean ok = r.getResponseCode() == BillingClient.BillingResponseCode.OK;
                if (ok) recover();
                for (Cb c : list) {
                    if (ok) c.ok(); else c.fail("billing_unavailable:" + r.getResponseCode());
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                synchronized (waiting) { connecting = false; }
            }
        });
    }

    @PluginMethod
    public void info(PluginCall call) {
        String inst = null;
        try {
            String pkg = getContext().getPackageName();
            if (Build.VERSION.SDK_INT >= 30) {
                inst = getContext().getPackageManager().getInstallSourceInfo(pkg).getInstallingPackageName();
            } else {
                inst = getContext().getPackageManager().getInstallerPackageName(pkg);
            }
        } catch (Exception ignored) { }
        JSObject r = new JSObject();
        r.put("installer", inst);
        r.put("fromPlay", "com.android.vending".equals(inst));
        call.resolve(r);
    }

    @PluginMethod
    public void products(PluginCall call) {
        JSArray ids = call.getArray("ids");
        List<QueryProductDetailsParams.Product> list = new ArrayList<>();
        try {
            for (Object o : ids.toList()) {
                list.add(QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(String.valueOf(o))
                        .setProductType(BillingClient.ProductType.INAPP)
                        .build());
            }
        } catch (Exception e) {
            call.reject("bad_ids");
            return;
        }
        if (list.isEmpty()) { call.reject("bad_ids"); return; }
        ready(new Cb() {
            @Override
            public void ok() {
                client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(list).build(), (br, res) -> {
                    JSArray out = new JSArray();
                    if (br.getResponseCode() == BillingClient.BillingResponseCode.OK && res != null) {
                        for (ProductDetails pd : res.getProductDetailsList()) {
                            details.put(pd.getProductId(), pd);
                            JSObject j = new JSObject();
                            j.put("id", pd.getProductId());
                            j.put("title", pd.getName());
                            ProductDetails.OneTimePurchaseOfferDetails o = pd.getOneTimePurchaseOfferDetails();
                            if (o != null) {
                                j.put("price", o.getFormattedPrice());
                                j.put("micros", o.getPriceAmountMicros());
                                j.put("currency", o.getPriceCurrencyCode());
                            }
                            out.put(j);
                        }
                    }
                    JSObject r = new JSObject();
                    r.put("products", out);
                    r.put("code", br.getResponseCode());
                    call.resolve(r);
                });
            }

            @Override
            public void fail(String why) { call.reject(why); }
        });
    }

    @PluginMethod
    public void buy(PluginCall call) {
        String id = call.getString("id");
        ProductDetails pd = id == null ? null : details.get(id);
        if (pd == null) { call.reject("unknown_product"); return; }
        if (buyCall != null) finishBuy("error", -2, null);
        buyCall = call;
        ready(new Cb() {
            @Override
            public void ok() {
                getActivity().runOnUiThread(() -> {
                    BillingFlowParams p = BillingFlowParams.newBuilder()
                            .setProductDetailsParamsList(Collections.singletonList(
                                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd).build()))
                            .build();
                    BillingResult r = client.launchBillingFlow(getActivity(), p);
                    if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) finishBuy("error", r.getResponseCode(), null);
                });
            }

            @Override
            public void fail(String why) { finishBuy("error", -1, null); }
        });
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> purchases) {
        int c = r.getResponseCode();
        if (c == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase p : purchases) handle(p, true);
        } else if (c == BillingClient.BillingResponseCode.USER_CANCELED) {
            finishBuy("canceled", c, null);
        } else {
            if (c == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) recover();
            finishBuy("error", c, null);
        }
    }

    /** Dokończ zakup: zużyj go (consume), żeby dało się wesprzeć ponownie. Bez consume Google zwraca pieniądze po 3 dniach. */
    private void handle(Purchase p, boolean fromFlow) {
        if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            if (fromFlow) finishBuy("pending", 0, p);
            return;
        }
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) return;
        client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), (br, token) -> {
            if (br.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                if (fromFlow && buyCall != null) finishBuy("purchased", 0, p);
                else notifyListeners("supportCompleted", purchaseJson(p, "purchased", 0), true);
            } else if (fromFlow) {
                finishBuy("error", br.getResponseCode(), p);
            }
        });
    }

    /** Zakupy niedokończone (odroczona płatność, zamknięta aplikacja) — dokończ przy starcie. */
    private void recover() {
        client.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (br, list) -> {
                    if (br.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null) {
                        for (Purchase p : list) handle(p, false);
                    }
                });
    }

    private JSObject purchaseJson(Purchase p, String status, int code) {
        JSObject j = new JSObject();
        j.put("status", status);
        j.put("code", code);
        if (p != null) {
            j.put("products", new JSArray(p.getProducts()));
            j.put("quantity", p.getQuantity());
        }
        return j;
    }

    private void finishBuy(String status, int code, Purchase p) {
        PluginCall c = buyCall;
        buyCall = null;
        if (c != null) c.resolve(purchaseJson(p, status, code));
    }
}
