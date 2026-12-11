package it.dexsite.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Il contenuto arriva fino ai bordi: il sito copre orologio e tasti con le fasce del colore del fondo.
        EdgeToEdge.enable(this);
    }
}
